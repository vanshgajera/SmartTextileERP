const { Customer, Order, Invoice } = require('../models');
const { logAudit } = require('../services/auditService');

// @route GET /api/customers
exports.listCustomers = async (req, res, next) => {
  try {
    const { search = '', stateCode = '', page = 1, limit = 50 } = req.query;
    const query = { tenantId: req.user.tenantId };
    if (search.trim()) {
      const rx = { $regex: search.trim(), $options: 'i' };
      query.$or = [{ name: rx }, { mobile: rx }, { gstin: rx }, { city: rx }];
    }
    if (stateCode) query.stateCode = stateCode;

    const skip = (Math.max(1, Number(page)) - 1) * Number(limit);
    const [customers, total] = await Promise.all([
      Customer.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).lean(),
      Customer.countDocuments(query),
    ]);

    const ids = customers.map((c) => c._id);
    const [orderAgg, invAgg] = await Promise.all([
      Order.aggregate([
        { $match: { customer: { $in: ids } } },
        { $group: { _id: '$customer', orderCount: { $sum: 1 }, totalOrderAmount: { $sum: '$totalAmount' } } },
      ]),
      Invoice.aggregate([
        { $match: { customer: { $in: ids }, documentType: 'tax_invoice', status: { $ne: 'cancelled' } } },
        { $group: { _id: '$customer', totalPurchase: { $sum: '$grandTotal' }, pendingPayment: { $sum: '$remainingBalance' } } },
      ]),
    ]);

    const oMap = Object.fromEntries(orderAgg.map((r) => [String(r._id), r]));
    const iMap = Object.fromEntries(invAgg.map((r) => [String(r._id), r]));

    const enriched = customers.map((c) => {
      const o = oMap[String(c._id)] || {};
      const iv = iMap[String(c._id)] || {};
      return {
        ...c,
        orderCount: o.orderCount || 0,
        totalPurchase: Number((iv.totalPurchase || o.totalOrderAmount || 0).toFixed(2)),
        pendingPayment: Number(((c.openingBalance || 0) + (iv.pendingPayment || 0)).toFixed(2)),
      };
    });

    res.json({
      success: true,
      data: enriched,
      pagination: { total, page: Number(page), limit: Number(limit), pages: Math.ceil(total / Number(limit)) },
    });
  } catch (err) {
    next(err);
  }
};

// @route GET /api/customers/:id
exports.getCustomer = async (req, res, next) => {
  try {
    const customer = await Customer.findOne({ _id: req.params.id, tenantId: req.user.tenantId }).lean();
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found.' });

    const [orders, invoices] = await Promise.all([
      Order.find({ customer: customer._id }).populate('design', 'designName designCode').sort({ orderDate: -1 }).lean(),
      Invoice.find({ customer: customer._id }).sort({ invoiceDate: -1 }).lean(),
    ]);

    const totalPurchase = invoices
      .filter((i) => i.documentType === 'tax_invoice' && i.status !== 'cancelled')
      .reduce((s, i) => s + (i.grandTotal || 0), 0);
    const pendingPayment = (customer.openingBalance || 0) + invoices
      .filter((i) => i.documentType === 'tax_invoice' && i.status !== 'cancelled')
      .reduce((s, i) => s + (i.remainingBalance || 0), 0);

    res.json({
      success: true,
      data: { ...customer, totalPurchase, pendingPayment, orders, invoices },
    });
  } catch (err) {
    next(err);
  }
};

// @route POST /api/customers
exports.createCustomer = async (req, res, next) => {
  try {
    const customer = await Customer.create({ ...req.body, tenantId: req.user.tenantId, createdBy: req.user._id });
    await logAudit({ req, action: 'CREATE', module: 'customers', recordId: customer._id, description: `Added customer: ${customer.name}` });
    res.status(201).json({ success: true, message: 'Customer added successfully.', data: customer });
  } catch (err) {
    next(err);
  }
};

// @route PUT /api/customers/:id
exports.updateCustomer = async (req, res, next) => {
  try {
    const customer = await Customer.findOneAndUpdate({ _id: req.params.id, tenantId: req.user.tenantId }, req.body, { new: true, runValidators: true });
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found.' });
    await logAudit({ req, action: 'UPDATE', module: 'customers', recordId: customer._id, description: `Updated customer: ${customer.name}` });
    res.json({ success: true, message: 'Customer updated successfully.', data: customer });
  } catch (err) {
    next(err);
  }
};

// @route DELETE /api/customers/:id
exports.deleteCustomer = async (req, res, next) => {
  try {
    const hasOrders = await Order.exists({ customer: req.params.id, tenantId: req.user.tenantId });
    if (hasOrders) {
      return res.status(400).json({ success: false, message: 'Cannot delete customer with existing orders. Deactivate instead.' });
    }
    const customer = await Customer.findOneAndDelete({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found.' });
    await logAudit({ req, action: 'DELETE', module: 'customers', recordId: customer._id, description: `Deleted customer: ${customer.name}` });
    res.json({ success: true, message: 'Customer deleted successfully.' });
  } catch (err) {
    next(err);
  }
};
