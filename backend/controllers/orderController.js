const { Order, Design, Counter } = require('../models');
const { getFinancialYear } = require('../services/calculationService');
const { logAudit } = require('../services/auditService');

exports.listOrders = async (req, res, next) => {
  try {
    const { search = '', status = '', customer = '' } = req.query;
    const query = { tenantId: req.user.tenantId };
    if (search.trim()) query.orderNumber = { $regex: search.trim(), $options: 'i' };
    if (status) query.status = status;
    if (customer) query.customer = customer;

    const data = await Order.find(query)
      .populate('customer', 'name mobile state stateCode gstin')
      .populate('design', 'designName designCode stitchCount designRate estimatedThreadConsumption threadConsumptionUnit defaultGstRate hsnSacCode')
      .populate('fabricMaterial', 'name color unit')
      .sort({ orderDate: -1 })
      .lean();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

exports.createOrder = async (req, res, next) => {
  try {
    const { design: designId, totalPieces, orderDate = new Date() } = req.body;
    const design = await Design.findOne({ _id: designId, tenantId: req.user.tenantId });
    if (!design) return res.status(404).json({ success: false, message: 'Selected design not found.' });

    const fy = getFinancialYear(orderDate);
    let orderNumber = '';
    do {
      const seq = await Counter.getNextSequence(`order_${req.user.tenantId}_${fy}`);
      orderNumber = `ORD-${fy}-${String(seq).padStart(3, '0')}`;
    } while (await Order.exists({ tenantId: req.user.tenantId, orderNumber }));

    const pieces = Number(totalPieces) || 1;
    const rate = req.body.ratePerPiece !== undefined ? Number(req.body.ratePerPiece) : design.designRate;

    const order = await Order.create({
      ...req.body,
      tenantId: req.user.tenantId,
      orderNumber,
      ratePerPiece: rate,
      totalStitchCount: pieces * (design.stitchCount || 0),
      threadRequirement: Number((pieces * (design.estimatedThreadConsumption || 0)).toFixed(2)),
      threadUnit: design.threadConsumptionUnit || 'meter',
      totalAmount: pieces * rate,
      createdBy: req.user._id,
    });

    await logAudit({ req, action: 'CREATE', module: 'orders', recordId: order._id, description: `Created order ${orderNumber}` });
    res.status(201).json({ success: true, message: 'Order created successfully.', data: order });
  } catch (err) {
    next(err);
  }
};

exports.updateOrder = async (req, res, next) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    Object.assign(order, req.body);
    if (req.body.design || req.body.totalPieces) {
      const design = await Design.findById(order.design);
      if (design) {
        order.totalStitchCount = order.totalPieces * (design.stitchCount || 0);
        order.threadRequirement = Number((order.totalPieces * (design.estimatedThreadConsumption || 0)).toFixed(2));
      }
    }
    await order.save();
    await logAudit({ req, action: 'UPDATE', module: 'orders', recordId: order._id, description: `Updated order ${order.orderNumber} (${order.status})` });
    res.json({ success: true, message: 'Order updated successfully.', data: order });
  } catch (err) {
    next(err);
  }
};

exports.deleteOrder = async (req, res, next) => {
  try {
    const order = await Order.findOneAndDelete({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
    await logAudit({ req, action: 'DELETE', module: 'orders', recordId: order._id, description: `Deleted order ${order.orderNumber}` });
    res.json({ success: true, message: 'Order deleted successfully.' });
  } catch (err) {
    next(err);
  }
};
