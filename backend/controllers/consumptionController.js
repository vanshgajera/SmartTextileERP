const { MaterialConsumption, Material, InventoryTransaction } = require('../models');
const { round2 } = require('../services/calculationService');
const { logAudit } = require('../services/auditService');

exports.listConsumptions = async (req, res, next) => {
  try {
    const { order = '', status = '' } = req.query;
    const query = { tenantId: req.user.tenantId };
    if (order) query.order = order;
    if (status) query.status = status;

    const data = await MaterialConsumption.find(query)
      .populate('order', 'orderNumber')
      .populate('material', 'name category color unit availableStock')
      .sort({ issuedDate: -1 })
      .lean();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

exports.createConsumption = async (req, res, next) => {
  try {
    const { order, material: materialId, quantityIssued, actualQuantityUsed = 0, quantityReturned = 0, status = 'issued', issuedDate = new Date(), notes = '' } = req.body;
    const mat = await Material.findOne({ _id: materialId, tenantId: req.user.tenantId });
    if (!mat) return res.status(404).json({ success: false, message: 'Material not found.' });

    const qIssued = Number(quantityIssued) || 0;
    const qUsed = Number(actualQuantityUsed) || 0;
    const qReturned = Number(quantityReturned) || 0;

    if (qIssued > mat.availableStock) {
      return res.status(400).json({
        success: false,
        message: `Insufficient stock for ${mat.name}. Available: ${mat.availableStock} ${mat.unit}`,
      });
    }

    const record = await MaterialConsumption.create({
      tenantId: req.user.tenantId,
      order,
      material: materialId,
      issuedDate,
      quantityIssued: qIssued,
      actualQuantityUsed: qUsed,
      quantityReturned: qReturned,
      status,
      notes,
      createdBy: req.user._id,
    });

    // Automatically update inventory ledger
    mat.issuedQty = round2(mat.issuedQty + qIssued);
    mat.returnedQty = round2(mat.returnedQty + qReturned);
    mat.usedQty = round2(mat.usedQty + qUsed);
    if (status === 'closed') mat.wastageQty = round2(mat.wastageQty + record.wasteQuantity);
    await mat.save();

    await InventoryTransaction.create({
      tenantId: req.user.tenantId,
      material: mat._id,
      transactionType: 'issue',
      quantity: -qIssued,
      rate: mat.purchaseRate,
      totalValue: round2(qIssued * mat.purchaseRate),
      balanceAfter: mat.availableStock,
      referenceModel: 'MaterialConsumption',
      referenceId: record._id,
      notes: notes || 'Material issued for order',
      transactionDate: issuedDate,
      createdBy: req.user._id,
    });

    await logAudit({ req, action: 'CREATE', module: 'consumption', recordId: record._id, description: `Issued ${qIssued} ${mat.unit} of ${mat.name}` });
    res.status(201).json({ success: true, message: 'Material consumption recorded and inventory updated.', data: record });
  } catch (err) {
    next(err);
  }
};

exports.updateConsumption = async (req, res, next) => {
  try {
    const record = await MaterialConsumption.findOne({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!record) return res.status(404).json({ success: false, message: 'Consumption record not found.' });

    const prevUsed = record.actualQuantityUsed;
    const prevReturned = record.quantityReturned;
    const prevWaste = record.wasteQuantity;

    if (req.body.actualQuantityUsed !== undefined) record.actualQuantityUsed = Number(req.body.actualQuantityUsed);
    if (req.body.quantityReturned !== undefined) record.quantityReturned = Number(req.body.quantityReturned);
    if (req.body.status !== undefined) record.status = req.body.status;
    if (req.body.notes !== undefined) record.notes = req.body.notes;
    await record.save();

    const mat = await Material.findById(record.material);
    if (mat) {
      mat.usedQty = Math.max(0, round2(mat.usedQty + (record.actualQuantityUsed - prevUsed)));
      mat.returnedQty = Math.max(0, round2(mat.returnedQty + (record.quantityReturned - prevReturned)));
      mat.wastageQty = Math.max(0, round2(mat.wastageQty + (record.wasteQuantity - prevWaste)));
      await mat.save();

      if (record.quantityReturned > prevReturned) {
        await InventoryTransaction.create({
          material: mat._id,
          transactionType: 'return',
          quantity: round2(record.quantityReturned - prevReturned),
          rate: mat.purchaseRate,
          balanceAfter: mat.availableStock,
          referenceModel: 'MaterialConsumption',
          referenceId: record._id,
          notes: 'Material returned to stock',
          createdBy: req.user._id,
        });
      }
    }

    res.json({ success: true, message: 'Consumption updated and stock synced.', data: record });
  } catch (err) {
    next(err);
  }
};

exports.deleteConsumption = async (req, res, next) => {
  try {
    const record = await MaterialConsumption.findOne({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!record) return res.status(404).json({ success: false, message: 'Record not found.' });
    const mat = await Material.findOne({ _id: record.material, tenantId: req.user.tenantId });
    if (mat) {
      mat.issuedQty = Math.max(0, round2(mat.issuedQty - record.quantityIssued));
      mat.returnedQty = Math.max(0, round2(mat.returnedQty - record.quantityReturned));
      mat.usedQty = Math.max(0, round2(mat.usedQty - record.actualQuantityUsed));
      mat.wastageQty = Math.max(0, round2(mat.wastageQty - record.wasteQuantity));
      await mat.save();
    }
    await MaterialConsumption.findOneAndDelete({ _id: req.params.id, tenantId: req.user.tenantId });
    res.json({ success: true, message: 'Consumption deleted and stock reversed.' });
  } catch (err) {
    next(err);
  }
};
