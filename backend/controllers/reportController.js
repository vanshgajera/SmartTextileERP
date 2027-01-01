const { Invoice, Purchase, Production, MaterialConsumption, Expense, Order } = require('../models');

// @route GET /api/reports/overview
exports.getReportsOverview = async (req, res, next) => {
  try {
    const { year = new Date().getFullYear(), month = '', customer = '', startDate = '', endDate = '' } = req.query;
    const tid = req.user.tenantId;
    const y = Number(year);

    const dateMatch = (field) => {
      if (startDate && endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        return { [field]: { $gte: new Date(startDate), $lte: end } };
      }
      if (month) {
        const m = Number(month);
        return { [field]: { $gte: new Date(y, m - 1, 1), $lte: new Date(y, m, 0, 23, 59, 59, 999) } };
      }
      return { [field]: { $gte: new Date(y, 0, 1), $lte: new Date(y, 11, 31, 23, 59, 59, 999) } };
    };

    const invMatch = {
      tenantId: tid,
      ...dateMatch('invoiceDate'),
      documentType: 'tax_invoice',
      status: { $ne: 'cancelled' },
      ...(customer ? { customer: require('mongoose').Types.ObjectId.createFromHexString(customer) } : {}),
    };

    const [
      monthlyProduction,
      customerSales,
      supplierPurchases,
      gstSummary,
      monthlyExpenses,
      workerProduction,
      machineProduction,
      pendingOrders,
      pendingInvoices,
      wastageSummary,
    ] = await Promise.all([
      Production.aggregate([
        { $match: { tenantId: tid, ...dateMatch('productionDate'), status: 'completed' } },
        {
          $group: {
            _id: { $month: '$productionDate' },
            pieces: { $sum: '$goodPieces' },
            rejected: { $sum: '$rejectedPieces' },
            fabricUsed: { $sum: '$fabricUsed' },
            threadUsed: { $sum: '$threadUsed' },
            wastage: { $sum: '$wastageQty' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Invoice.aggregate([
        { $match: invMatch },
        { $lookup: { from: 'customers', localField: 'customer', foreignField: '_id', as: 'cust' } },
        { $unwind: '$cust' },
        {
          $group: {
            _id: '$cust._id',
            customerName: { $first: '$cust.name' },
            gstin: { $first: '$cust.gstin' },
            invoiceCount: { $sum: 1 },
            taxableValue: { $sum: '$taxableValue' },
            gst: { $sum: { $add: ['$totalCgst', '$totalSgst', '$totalIgst'] } },
            totalSales: { $sum: '$grandTotal' },
            pending: { $sum: '$remainingBalance' },
          },
        },
        { $sort: { totalSales: -1 } },
      ]),
      Purchase.aggregate([
        { $match: { tenantId: tid, ...dateMatch('purchaseDate') } },
        { $lookup: { from: 'suppliers', localField: 'supplier', foreignField: '_id', as: 'sup' } },
        { $unwind: '$sup' },
        {
          $group: {
            _id: '$sup._id',
            supplierName: { $first: '$sup.name' },
            purchaseCount: { $sum: 1 },
            taxableValue: { $sum: '$taxableValue' },
            totalPurchase: { $sum: '$grandTotal' },
            pending: { $sum: '$pendingAmount' },
          },
        },
        { $sort: { totalPurchase: -1 } },
      ]),
      Invoice.aggregate([
        { $match: invMatch },
        {
          $group: {
            _id: '$month',
            taxable: { $sum: '$taxableValue' },
            cgst: { $sum: '$totalCgst' },
            sgst: { $sum: '$totalSgst' },
            igst: { $sum: '$totalIgst' },
            totalSales: { $sum: '$grandTotal' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Expense.aggregate([
        { $match: { tenantId: tid, ...dateMatch('expenseDate'), isCostOfMaterial: { $ne: true } } },
        { $group: { _id: { $month: '$expenseDate' }, expenses: { $sum: '$amount' } } },
        { $sort: { _id: 1 } },
      ]),
      Production.aggregate([
        { $match: { tenantId: tid, ...dateMatch('productionDate'), status: 'completed' } },
        { $lookup: { from: 'workers', localField: 'worker', foreignField: '_id', as: 'w' } },
        { $unwind: '$w' },
        {
          $group: {
            _id: '$w._id',
            workerName: { $first: '$w.name' },
            pieces: { $sum: '$goodPieces' },
            rejected: { $sum: '$rejectedPieces' },
            wastage: { $sum: '$wastageQty' },
          },
        },
        { $sort: { pieces: -1 } },
      ]),
      Production.aggregate([
        { $match: { tenantId: tid, ...dateMatch('productionDate'), status: 'completed' } },
        { $lookup: { from: 'machines', localField: 'machine', foreignField: '_id', as: 'm' } },
        { $unwind: '$m' },
        {
          $group: {
            _id: '$m._id',
            machineName: { $first: '$m.machineName' },
            machineNumber: { $first: '$m.machineNumber' },
            pieces: { $sum: '$goodPieces' },
            stitches: { $sum: '$totalStitchCount' },
          },
        },
        { $sort: { pieces: -1 } },
      ]),
      Order.find({ tenantId: tid, status: { $in: ['Pending', 'Processing'] } })
        .populate('customer', 'name')
        .populate('design', 'designName designCode')
        .sort({ deliveryDate: 1 })
        .lean(),
      Invoice.find({ tenantId: tid, documentType: 'tax_invoice', status: { $in: ['unpaid', 'partial'] } })
        .populate('customer', 'name mobile')
        .sort({ invoiceDate: -1 })
        .lean(),
      MaterialConsumption.aggregate([
        { $match: { tenantId: tid, ...dateMatch('issuedDate') } },
        {
          $group: {
            _id: null,
            issued: { $sum: '$quantityIssued' },
            used: { $sum: '$actualQuantityUsed' },
            returned: { $sum: '$quantityReturned' },
            waste: { $sum: '$wasteQuantity' },
          },
        },
      ]),
    ]);

    // Build monthly P&L merging GST sales, expenses
    const expMap = Object.fromEntries(monthlyExpenses.map((e) => [e._id, e.expenses]));
    const monthlyPnL = gstSummary.map((g) => ({
      month: g._id,
      taxableSales: g.taxable,
      gst: g.cgst + g.sgst + g.igst,
      grossSales: g.totalSales,
      expenses: expMap[g._id] || 0,
      netProfit: Number((g.taxable - (expMap[g._id] || 0)).toFixed(2)),
    }));

    res.json({
      success: true,
      filters: { year: y, month, customer, startDate, endDate },
      monthlyProduction,
      customerSales,
      supplierPurchases,
      gstSummary,
      monthlyPnL,
      workerProduction,
      machineProduction,
      pendingOrders,
      pendingInvoices,
      wastageSummary: wastageSummary[0] || { issued: 0, used: 0, returned: 0, waste: 0 },
    });
  } catch (err) {
    next(err);
  }
};
