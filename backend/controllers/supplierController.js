const { Supplier, Purchase } = require('../models');
const { logAudit } = require('../services/auditService');

exports.listSuppliers = async (req, res, next) => {
  try {
    const { search = '', page = 1, limit = 50 } = req.query;
    const query = { tenantId: req.user.tenantId };
    if (search.trim()) {
      const rx = { $regex: search.trim(), $options: 'i' };
      query.$or = [{ name: rx }, { mobile: rx }, { gstin: rx }, { city: rx }];
    }
    const skip = (Math.max(1, Number(page)) - 1) * Number(limit);
    const [suppliers, total] = await Promise.all([
      Supplier.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).lean(),
      Supplier.countDocuments(query),
    ]);

    const ids = suppliers.map((s) => s._id);
    const purAgg = await Purchase.aggregate([
      { $match: { supplier: { $in: ids } } },
      { $group: { _id: '$supplier', purchaseCount: { $sum: 1 }, totalPurchase: { $sum: '$grandTotal' }, pendingPayment: { $sum: '$pendingAmount' } } },
    ]);
    const pMap = Object.fromEntries(purAgg.map((r) => [String(r._id), r]));

    const enriched = suppliers.map((s) => {
      const p = pMap[String(s._id)] || {};
      return {
        ...s,
        purchaseCount: p.purchaseCount || 0,
        totalPurchase: Number((p.totalPurchase || 0).toFixed(2)),
        pendingPayment: Number(((s.openingBalance || 0) + (p.pendingPayment || 0)).toFixed(2)),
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

exports.getSupplier = async (req, res, next) => {
  try {
    const supplier = await Supplier.findOne({ _id: req.params.id, tenantId: req.user.tenantId }).lean();
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found.' });
    const purchases = await Purchase.find({ supplier: supplier._id }).sort({ purchaseDate: -1 }).lean();
    const totalPurchase = purchases.reduce((s, p) => s + (p.grandTotal || 0), 0);
    const pendingPayment = (supplier.openingBalance || 0) + purchases.reduce((s, p) => s + (p.pendingAmount || 0), 0);
    res.json({ success: true, data: { ...supplier, totalPurchase, pendingPayment, purchases } });
  } catch (err) {
    next(err);
  }
};

exports.createSupplier = async (req, res, next) => {
  try {
    const supplier = await Supplier.create({ ...req.body, tenantId: req.user.tenantId, createdBy: req.user._id });
    await logAudit({ req, action: 'CREATE', module: 'suppliers', recordId: supplier._id, description: `Added supplier: ${supplier.name}` });
    res.status(201).json({ success: true, message: 'Supplier added successfully.', data: supplier });
  } catch (err) {
    next(err);
  }
};

exports.updateSupplier = async (req, res, next) => {
  try {
    const supplier = await Supplier.findOneAndUpdate({ _id: req.params.id, tenantId: req.user.tenantId }, req.body, { new: true, runValidators: true });
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found.' });
    await logAudit({ req, action: 'UPDATE', module: 'suppliers', recordId: supplier._id, description: `Updated supplier: ${supplier.name}` });
    res.json({ success: true, message: 'Supplier updated successfully.', data: supplier });
  } catch (err) {
    next(err);
  }
};

exports.deleteSupplier = async (req, res, next) => {
  try {
    const hasPurchases = await Purchase.exists({ supplier: req.params.id, tenantId: req.user.tenantId });
    if (hasPurchases) {
      return res.status(400).json({ success: false, message: 'Cannot delete supplier with existing purchases.' });
    }
    const supplier = await Supplier.findOneAndDelete({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found.' });
    await logAudit({ req, action: 'DELETE', module: 'suppliers', recordId: supplier._id, description: `Deleted supplier: ${supplier.name}` });
    res.json({ success: true, message: 'Supplier deleted successfully.' });
  } catch (err) {
    next(err);
  }
};
