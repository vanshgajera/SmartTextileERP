const { Material, InventoryTransaction } = require('../models');
const { logAudit } = require('../services/auditService');

// @route GET /api/materials?category=fabric or category=thread,zari,needle,other
exports.listMaterials = async (req, res, next) => {
  try {
    const { category = '', search = '', lowStock = '' } = req.query;
    const query = { tenantId: req.user.tenantId };
    if (category) {
      const cats = category.split(',').map((s) => s.trim()).filter(Boolean);
      query.category = cats.length === 1 ? cats[0] : { $in: cats };
    }
    if (search.trim()) {
      const rx = { $regex: search.trim(), $options: 'i' };
      query.$or = [{ name: rx }, { sku: rx }, { color: rx }, { brand: rx }, { fabricType: rx }];
    }
    if (lowStock === 'true') {
      query.$expr = { $lte: ['$availableStock', '$minimumStockAlert'] };
    }
    const materials = await Material.find(query).sort({ category: 1, name: 1 }).lean();
    res.json({ success: true, data: materials });
  } catch (err) {
    next(err);
  }
};

exports.createMaterial = async (req, res, next) => {
  try {
    const material = await Material.create({ ...req.body, tenantId: req.user.tenantId, createdBy: req.user._id });
    if (material.openingStock > 0) {
      await InventoryTransaction.create({
        tenantId: req.user.tenantId,
        material: material._id,
        transactionType: 'opening',
        quantity: material.openingStock,
        rate: material.purchaseRate,
        totalValue: Number((material.openingStock * material.purchaseRate).toFixed(2)),
        balanceAfter: material.availableStock,
        referenceModel: 'Manual',
        notes: 'Opening stock entry',
        createdBy: req.user._id,
      });
    }
    await logAudit({ req, action: 'CREATE', module: 'materials', recordId: material._id, description: `Added material: ${material.name}` });
    res.status(201).json({ success: true, message: 'Material added successfully.', data: material });
  } catch (err) {
    next(err);
  }
};

exports.updateMaterial = async (req, res, next) => {
  try {
    const material = await Material.findOne({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!material) return res.status(404).json({ success: false, message: 'Material not found.' });
    Object.assign(material, req.body);
    await material.save(); // fires pre-save calcStock
    await logAudit({ req, action: 'UPDATE', module: 'materials', recordId: material._id, description: `Updated material: ${material.name}` });
    res.json({ success: true, message: 'Material updated successfully.', data: material });
  } catch (err) {
    next(err);
  }
};

exports.deleteMaterial = async (req, res, next) => {
  try {
    const material = await Material.findOneAndDelete({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!material) return res.status(404).json({ success: false, message: 'Material not found.' });
    await logAudit({ req, action: 'DELETE', module: 'materials', recordId: material._id, description: `Deleted material: ${material.name}` });
    res.json({ success: true, message: 'Material deleted successfully.' });
  } catch (err) {
    next(err);
  }
};

exports.getMaterialHistory = async (req, res, next) => {
  try {
    const tx = await InventoryTransaction.find({ tenantId: req.user.tenantId, material: req.params.id }).sort({ transactionDate: -1 }).limit(100).lean();
    res.json({ success: true, data: tx });
  } catch (err) {
    next(err);
  }
};
