const { Purchase, Material, Supplier, Company, InventoryTransaction, Counter } = require('../models');
const { calculateLineGST, getFinancialYear, round2 } = require('../services/calculationService');
const { logAudit } = require('../services/auditService');

exports.listPurchases = async (req, res, next) => {
  try {
    const { search = '', supplier = '', paymentStatus = '' } = req.query;
    const query = { tenantId: req.user.tenantId };
    if (search.trim()) query.purchaseNumber = { $regex: search.trim(), $options: 'i' };
    if (supplier) query.supplier = supplier;
    if (paymentStatus) query.paymentStatus = paymentStatus;
    const data = await Purchase.find(query).populate('supplier', 'name gstin state stateCode').sort({ purchaseDate: -1 }).lean();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

exports.createPurchase = async (req, res, next) => {
  try {
    const body = typeof req.body.data === 'string' ? JSON.parse(req.body.data) : req.body;
    const { supplier: supplierId, supplierInvoiceNo = '', purchaseDate = new Date(), items = [], paidAmount = 0, notes = '' } = body;

    if (!supplierId || !items.length) {
      return res.status(400).json({ success: false, message: 'Supplier and at least one item are required.' });
    }

    const [company, supplier] = await Promise.all([
      Company.findOne({ tenantId: req.user.tenantId }),
      Supplier.findOne({ _id: supplierId, tenantId: req.user.tenantId }),
    ]);
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found.' });

    const isInterstate = company ? company.stateCode !== supplier.stateCode : false;
    let subtotal = 0, totalDiscount = 0, taxableValue = 0, totalCgst = 0, totalSgst = 0, totalIgst = 0;

    const builtItems = [];
    for (const raw of items) {
      const mat = await Material.findOne({ _id: raw.material, tenantId: req.user.tenantId });
      if (!mat) return res.status(404).json({ success: false, message: `Material not found: ${raw.material}` });
      const gstRate = raw.gstRate !== undefined ? Number(raw.gstRate) : mat.defaultGstRate || 5;
      const calc = calculateLineGST({
        quantity: raw.quantity,
        rate: raw.rate,
        discountPercent: raw.discountPercent || 0,
        gstRate,
        isInterstate,
      });
      subtotal = round2(subtotal + calc.gross);
      totalDiscount = round2(totalDiscount + calc.discountAmount);
      taxableValue = round2(taxableValue + calc.taxableAmount);
      totalCgst = round2(totalCgst + calc.cgst);
      totalSgst = round2(totalSgst + calc.sgst);
      totalIgst = round2(totalIgst + calc.igst);

      builtItems.push({
        material: mat._id,
        materialName: mat.name,
        hsnCode: raw.hsnCode || mat.hsnCode || '',
        quantity: Number(raw.quantity),
        unit: mat.unit,
        rate: Number(raw.rate),
        discountPercent: Number(raw.discountPercent || 0),
        discountAmount: calc.discountAmount,
        taxableAmount: calc.taxableAmount,
        gstRate,
        cgst: calc.cgst,
        sgst: calc.sgst,
        igst: calc.igst,
        totalAmount: calc.finalAmount,
      });
    }

    const rawTotal = round2(taxableValue + totalCgst + totalSgst + totalIgst);
    const grandTotal = Math.round(rawTotal);
    const roundOff = round2(grandTotal - rawTotal);
    const paid = Number(paidAmount) || 0;
    const pending = Math.max(0, grandTotal - paid);

    const fy = getFinancialYear(purchaseDate);
    let purchaseNumber = '';
    do {
      const seq = await Counter.getNextSequence(`purchase_${req.user.tenantId}_${fy}`);
      purchaseNumber = `PO-${fy}-${String(seq).padStart(3, '0')}`;
    } while (await Purchase.exists({ tenantId: req.user.tenantId, purchaseNumber }));

    const purchase = await Purchase.create({
      tenantId: req.user.tenantId,
      purchaseNumber,
      supplier: supplier._id,
      supplierInvoiceNo,
      purchaseDate,
      isInterstate,
      items: builtItems,
      subtotal,
      totalDiscount,
      taxableValue,
      totalCgst,
      totalSgst,
      totalIgst,
      roundOff,
      grandTotal,
      paidAmount: paid,
      pendingAmount: pending,
      paymentStatus: pending === 0 ? 'paid' : paid > 0 ? 'partial' : 'unpaid',
      invoiceAttachment: req.file ? `/uploads/documents/${req.file.filename}` : '',
      notes,
      createdBy: req.user._id,
    });

    // Update stock ledger & InventoryTransaction atomically per item
    for (const item of builtItems) {
      const mat = await Material.findById(item.material);
      if (mat) {
        mat.purchasedQty = round2(mat.purchasedQty + item.quantity);
        mat.purchaseRate = item.rate;
        await mat.save();
        await InventoryTransaction.create({
          tenantId: req.user.tenantId,
          material: mat._id,
          transactionType: 'purchase',
          quantity: item.quantity,
          rate: item.rate,
          totalValue: item.taxableAmount,
          balanceAfter: mat.availableStock,
          referenceModel: 'Purchase',
          referenceId: purchase._id,
          notes: `Purchase ${purchaseNumber}`,
          transactionDate: purchaseDate,
          createdBy: req.user._id,
        });
      }
    }

    await logAudit({ req, action: 'CREATE', module: 'purchases', recordId: purchase._id, description: `Recorded purchase ${purchaseNumber}` });
    res.status(201).json({ success: true, message: 'Purchase saved and stock updated.', data: purchase });
  } catch (err) {
    next(err);
  }
};

exports.deletePurchase = async (req, res, next) => {
  try {
    const purchase = await Purchase.findOne({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!purchase) return res.status(404).json({ success: false, message: 'Purchase not found.' });
    // Reverse purchased stock quantities
    for (const item of purchase.items) {
      const mat = await Material.findOne({ _id: item.material, tenantId: req.user.tenantId });
      if (mat) {
        mat.purchasedQty = Math.max(0, round2(mat.purchasedQty - item.quantity));
        await mat.save();
      }
    }
    await Purchase.findOneAndDelete({ _id: req.params.id, tenantId: req.user.tenantId });
    await logAudit({ req, action: 'DELETE', module: 'purchases', recordId: purchase._id, description: `Deleted purchase ${purchase.purchaseNumber}` });
    res.json({ success: true, message: 'Purchase deleted and stock reversed.' });
  } catch (err) {
    next(err);
  }
};
