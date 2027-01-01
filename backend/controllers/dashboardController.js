const {
  Customer, Supplier, Worker, Machine, Order, Material,
  Production, Invoice, Expense, MaterialConsumption, Purchase,
} = require('../models');
const { getCache, setCache } = require('../config/redis');

const getDateRange = ({ mode = 'monthly', year, month, startDate, endDate }) => {
  const now = new Date();
  const y = Number(year) || now.getFullYear();
  const m = Number(month) || now.getMonth() + 1;

  if (mode === 'custom' && startDate && endDate) {
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    return { start, end, label: `${startDate} to ${endDate}` };
  }
  if (mode === 'yearly') {
    return {
      start: new Date(y, 0, 1, 0, 0, 0, 0),
      end: new Date(y, 11, 31, 23, 59, 59, 999),
      label: `Year ${y}`,
    };
  }
  // default: monthly
  const lastDay = new Date(y, m, 0).getDate();
  const monthName = new Date(y, m - 1, 1).toLocaleString('en-IN', { month: 'long' });
  return {
    start: new Date(y, m - 1, 1, 0, 0, 0, 0),
    end: new Date(y, m - 1, lastDay, 23, 59, 59, 999),
    label: `${monthName} ${y}`,
  };
};

// @route   GET /api/dashboard/summary
exports.getDashboardSummary = async (req, res, next) => {
  try {
    const { mode = 'monthly', year, month, startDate, endDate } = req.query;
    const tid = req.user.tenantId;
    const cacheKey = `dashboard:${tid}:${mode}:${year || ''}:${month || ''}:${startDate || ''}:${endDate || ''}`;
    const cached = await getCache(cacheKey);
    if (cached) {
      res.set('X-Cache', 'HIT');
      return res.json(cached);
    }

    const now = new Date();
    const chartYear = Number(year) || now.getFullYear();
    const { start, end, label } = getDateRange({ mode, year, month, startDate, endDate });

    const [
      totalCustomers,
      totalSuppliers,
      totalWorkers,
      totalMachines,
      orderCountsAgg,
      stockAgg,
      productionPeriodAgg,
      salesPeriodAgg,
      expensePeriodAgg,
      materialCostAgg,
      wastagePeriodAgg,
      monthlySalesSeries,
      monthlyProductionSeries,
      monthlyExpenseSeries,
      orderStatusBreakdown,
      lowStockItems,
      recentOrders,
      pendingInvoices,
    ] = await Promise.all([
      Customer.countDocuments({ tenantId: tid, isActive: true }),
      Supplier.countDocuments({ tenantId: tid, isActive: true }),
      Worker.countDocuments({ tenantId: tid, status: 'active' }),
      Machine.countDocuments({ tenantId: tid, status: { $ne: 'retired' } }),
      Order.aggregate([
        { $match: { tenantId: tid } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Material.aggregate([
        { $match: { tenantId: tid, isActive: true } },
        {
          $group: {
            _id: '$category',
            totalStock: { $sum: '$availableStock' },
            totalValue: { $sum: '$stockValue' },
          },
        },
      ]),
      Production.aggregate([
        { $match: { tenantId: tid, productionDate: { $gte: start, $lte: end }, status: 'completed' } },
        {
          $group: {
            _id: null,
            totalPieces: { $sum: '$goodPieces' },
            totalStitches: { $sum: '$totalStitchCount' },
            totalWastage: { $sum: '$wastageQty' },
          },
        },
      ]),
      Invoice.aggregate([
        {
          $match: {
            tenantId: tid,
            invoiceDate: { $gte: start, $lte: end },
            documentType: 'tax_invoice',
            status: { $ne: 'cancelled' },
          },
        },
        {
          $group: {
            _id: null,
            totalSales: { $sum: '$grandTotal' },
            taxableValue: { $sum: '$taxableValue' },
            totalCgst: { $sum: '$totalCgst' },
            totalSgst: { $sum: '$totalSgst' },
            totalIgst: { $sum: '$totalIgst' },
            totalGst: { $sum: { $add: ['$totalCgst', '$totalSgst', '$totalIgst'] } },
            pendingReceivable: { $sum: '$remainingBalance' },
          },
        },
      ]),
      // Operating expenses only (exclude linked material purchases to avoid double-counting!)
      Expense.aggregate([
        {
          $match: {
            tenantId: tid,
            expenseDate: { $gte: start, $lte: end },
            isCostOfMaterial: { $ne: true },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      // Cost of materials purchased in the period (tracked separately from operating expenses)
      Purchase.aggregate([
        { $match: { tenantId: tid, purchaseDate: { $gte: start, $lte: end } } },
        { $group: { _id: null, total: { $sum: '$taxableValue' } } },
      ]),
      MaterialConsumption.aggregate([
        { $match: { tenantId: tid, issuedDate: { $gte: start, $lte: end }, status: 'closed' } },
        { $group: { _id: null, totalWaste: { $sum: '$wasteQuantity' } } },
      ]),
      // Year-wide monthly sales chart
      Invoice.aggregate([
        {
          $match: {
            tenantId: tid,
            year: chartYear,
            documentType: 'tax_invoice',
            status: { $ne: 'cancelled' },
          },
        },
        {
          $group: {
            _id: '$month',
            sales: { $sum: '$grandTotal' },
            gst: { $sum: { $add: ['$totalCgst', '$totalSgst', '$totalIgst'] } },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      // Year-wide monthly production chart
      Production.aggregate([
        {
          $match: {
            tenantId: tid,
            productionDate: {
              $gte: new Date(chartYear, 0, 1),
              $lte: new Date(chartYear, 11, 31, 23, 59, 59, 999),
            },
            status: 'completed',
          },
        },
        {
          $group: {
            _id: { $month: '$productionDate' },
            pieces: { $sum: '$goodPieces' },
            wastage: { $sum: '$wastageQty' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      // Year-wide monthly expenses chart (excluding double-counted material purchases)
      Expense.aggregate([
        {
          $match: {
            tenantId: tid,
            expenseDate: {
              $gte: new Date(chartYear, 0, 1),
              $lte: new Date(chartYear, 11, 31, 23, 59, 59, 999),
            },
            isCostOfMaterial: { $ne: true },
          },
        },
        {
          $group: {
            _id: { $month: '$expenseDate' },
            expenses: { $sum: '$amount' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Order.aggregate([{ $match: { tenantId: tid } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      Material.find({
        tenantId: tid,
        isActive: true,
        $expr: { $lte: ['$availableStock', '$minimumStockAlert'] },
      })
        .select('name category color availableStock minimumStockAlert unit')
        .limit(8)
        .lean(),
      Order.find({ tenantId: tid })
        .populate('customer', 'name')
        .populate('design', 'designName designCode')
        .sort({ orderDate: -1 })
        .limit(6)
        .lean(),
      Invoice.find({
        tenantId: tid,
        documentType: 'tax_invoice',
        status: { $in: ['unpaid', 'partial'] },
      })
        .populate('customer', 'name')
        .sort({ invoiceDate: -1 })
        .limit(5)
        .lean(),
    ]);

    // Compute Order totals
    const orderStatusMap = {};
    let totalOrders = 0;
    for (const row of orderCountsAgg) {
      orderStatusMap[row._id] = row.count;
      totalOrders += row.count;
    }
    const completedOrders = (orderStatusMap.Completed || 0) + (orderStatusMap.Delivered || 0);
    const pendingOrders = (orderStatusMap.Pending || 0) + (orderStatusMap.Processing || 0);

    // Compute Fabric & Thread Stock totals
    let totalFabricStock = 0;
    let totalFabricValue = 0;
    let totalThreadStock = 0;
    let totalThreadValue = 0;
    for (const row of stockAgg) {
      if (row._id === 'fabric') {
        totalFabricStock = Number(row.totalStock.toFixed(2));
        totalFabricValue = Number(row.totalValue.toFixed(2));
      } else if (['thread', 'zari'].includes(row._id)) {
        totalThreadStock = Number((totalThreadStock + row.totalStock).toFixed(2));
        totalThreadValue = Number((totalThreadValue + row.totalValue).toFixed(2));
      }
    }

    const monthlyProduction = productionPeriodAgg[0]?.totalPieces || 0;
    const totalStitches = productionPeriodAgg[0]?.totalStitches || 0;
    const salesData = salesPeriodAgg[0] || {};
    const monthlySales = Number((salesData.totalSales || 0).toFixed(2));
    const totalGst = Number((salesData.totalGst || 0).toFixed(2));
    const monthlyExpenses = Number((expensePeriodAgg[0]?.total || 0).toFixed(2));
    const costOfMaterials = Number((materialCostAgg[0]?.total || 0).toFixed(2));
    // Net Profit = Sales (excl. GST or taxable revenue) - Operating Expenses - Cost of Materials (no double counting)
    const taxableSales = Number((salesData.taxableValue || 0).toFixed(2));
    const profitAndLoss = Number((taxableSales - monthlyExpenses - costOfMaterials).toFixed(2));
    const totalWastage = Number(
      ((wastagePeriodAgg[0]?.totalWaste || 0) + (productionPeriodAgg[0]?.totalWastage || 0)).toFixed(2)
    );

    // Build 12-month arrays for charts
    const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const salesArr = Array(12).fill(0);
    const gstArr = Array(12).fill(0);
    const prodArr = Array(12).fill(0);
    const expArr = Array(12).fill(0);
    const wasteArr = Array(12).fill(0);

    monthlySalesSeries.forEach((r) => {
      salesArr[r._id - 1] = Number(r.sales.toFixed(2));
      gstArr[r._id - 1] = Number(r.gst.toFixed(2));
    });
    monthlyProductionSeries.forEach((r) => {
      prodArr[r._id - 1] = r.pieces;
      wasteArr[r._id - 1] = Number(r.wastage.toFixed(2));
    });
    monthlyExpenseSeries.forEach((r) => {
      expArr[r._id - 1] = Number(r.expenses.toFixed(2));
    });

    const payload = {
      success: true,
      period: { mode, label, start, end, chartYear },
      cards: {
        totalCustomers,
        totalSuppliers,
        totalWorkers,
        totalMachines,
        totalOrders,
        completedOrders,
        pendingOrders,
        totalFabricStock,
        totalFabricValue,
        totalThreadStock,
        totalThreadValue,
        monthlyProduction,
        totalStitches,
        monthlySales,
        taxableSales,
        monthlyExpenses,
        costOfMaterials,
        totalGst,
        totalCgst: Number((salesData.totalCgst || 0).toFixed(2)),
        totalSgst: Number((salesData.totalSgst || 0).toFixed(2)),
        totalIgst: Number((salesData.totalIgst || 0).toFixed(2)),
        profitAndLoss,
        totalWastage,
        pendingReceivable: Number((salesData.pendingReceivable || 0).toFixed(2)),
      },
      charts: {
        labels: monthLabels,
        sales: salesArr,
        gst: gstArr,
        production: prodArr,
        expenses: expArr,
        wastage: wasteArr,
        orderStatus: orderStatusBreakdown.map((r) => ({ status: r._id, count: r.count })),
      },
      alerts: {
        lowStockCount: lowStockItems.length,
        lowStockItems,
        pendingInvoiceCount: pendingInvoices.length,
        pendingInvoices,
      },
      recentOrders,
    };

    await setCache(cacheKey, payload, 30);
    res.set('X-Cache', 'MISS');
    res.json(payload);
  } catch (err) {
    next(err);
  }
};

// @route   GET /api/dashboard/notifications
exports.getNotifications = async (req, res, next) => {
  try {
    const tid = req.user.tenantId;
    const [lowStock, overdueOrders, maintenanceDue] = await Promise.all([
      Material.find({
        tenantId: tid,
        isActive: true,
        $expr: { $lte: ['$availableStock', '$minimumStockAlert'] },
      })
        .select('name category availableStock minimumStockAlert unit')
        .limit(10)
        .lean(),
      Order.find({
        tenantId: tid,
        status: { $in: ['Pending', 'Processing'] },
        deliveryDate: { $lt: new Date() },
      })
        .populate('customer', 'name')
        .select('orderNumber deliveryDate status')
        .limit(5)
        .lean(),
      Machine.find({
        tenantId: tid,
        status: { $in: ['maintenance', 'breakdown'] },
      })
        .select('machineName machineNumber status')
        .limit(5)
        .lean(),
    ]);

    const notifications = [
      ...lowStock.map((m) => ({
        id: `stock-${m._id}`,
        type: 'warning',
        title: 'Low Stock Alert',
        message: `${m.name} (${m.availableStock} ${m.unit} left, min ${m.minimumStockAlert})`,
        module: m.category === 'fabric' ? '/fabrics' : '/threads',
      })),
      ...overdueOrders.map((o) => ({
        id: `order-${o._id}`,
        type: 'danger',
        title: 'Overdue Order',
        message: `${o.orderNumber} for ${o.customer?.name || 'Customer'} is past delivery date`,
        module: '/orders',
      })),
      ...maintenanceDue.map((mc) => ({
        id: `machine-${mc._id}`,
        type: 'info',
        title: `Machine ${mc.status === 'breakdown' ? 'Breakdown' : 'Maintenance'}`,
        message: `${mc.machineName} (${mc.machineNumber}) requires attention`,
        module: '/machines',
      })),
    ];

    res.json({ success: true, count: notifications.length, data: notifications });
  } catch (err) {
    next(err);
  }
};
