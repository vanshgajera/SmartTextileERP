const { Production, Order, Design } = require('../models');
const { logAudit } = require('../services/auditService');

exports.listProduction = async (req, res, next) => {
  try {
    const { status = '', machine = '', worker = '', order = '' } = req.query;
    const tid = req.user.tenantId;
    const query = { tenantId: tid };
    if (status) query.status = status;
    if (machine) query.machine = machine;
    if (worker) query.worker = worker;
    if (order) query.order = order;

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(todayStart.getTime() - 6 * 86400000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [records, dailyAgg, weeklyAgg, monthlyAgg] = await Promise.all([
      Production.find(query)
        .populate('order', 'orderNumber totalPieces completedPieces')
        .populate('design', 'designName designCode stitchCount')
        .populate('machine', 'machineName machineNumber')
        .populate('worker', 'name workerCode')
        .sort({ productionDate: -1 })
        .lean(),
      Production.aggregate([
        { $match: { tenantId: tid, productionDate: { $gte: todayStart }, status: 'completed' } },
        { $group: { _id: null, pieces: { $sum: '$goodPieces' }, wastage: { $sum: '$wastageQty' } } },
      ]),
      Production.aggregate([
        { $match: { tenantId: tid, productionDate: { $gte: weekStart }, status: 'completed' } },
        { $group: { _id: null, pieces: { $sum: '$goodPieces' }, wastage: { $sum: '$wastageQty' } } },
      ]),
      Production.aggregate([
        { $match: { tenantId: tid, productionDate: { $gte: monthStart }, status: 'completed' } },
        { $group: { _id: null, pieces: { $sum: '$goodPieces' }, wastage: { $sum: '$wastageQty' } } },
      ]),
    ]);

    res.json({
      success: true,
      summary: {
        dailyPieces: dailyAgg[0]?.pieces || 0,
        weeklyPieces: weeklyAgg[0]?.pieces || 0,
        monthlyPieces: monthlyAgg[0]?.pieces || 0,
        monthlyWastage: Number((monthlyAgg[0]?.wastage || 0).toFixed(2)),
      },
      data: records,
    });
  } catch (err) {
    next(err);
  }
};

exports.createProduction = async (req, res, next) => {
  try {
    const design = await Design.findById(req.body.design);
    const pieces = Number(req.body.piecesProduced) || 0;
    const rejected = Number(req.body.rejectedPieces) || 0;
    const good = Math.max(0, pieces - rejected);
    const totalStitchCount = req.body.totalStitchCount || good * (design?.stitchCount || 0);

    const prod = await Production.create({ ...req.body, tenantId: req.user.tenantId, totalStitchCount, createdBy: req.user._id });

    // Sync completed pieces back to Order
    const agg = await Production.aggregate([
      { $match: { order: prod.order, status: 'completed' } },
      { $group: { _id: null, totalGood: { $sum: '$goodPieces' } } },
    ]);
    const order = await Order.findById(prod.order);
    if (order) {
      order.completedPieces = agg[0]?.totalGood || 0;
      if (order.completedPieces >= order.totalPieces && order.status !== 'Delivered') {
        order.status = 'Completed';
      } else if (order.status === 'Pending' && order.completedPieces > 0) {
        order.status = 'Processing';
      }
      await order.save();
    }

    await logAudit({ req, action: 'CREATE', module: 'production', recordId: prod._id, description: `Logged production: ${good} pcs` });
    res.status(201).json({ success: true, message: 'Production logged successfully.', data: prod });
  } catch (err) {
    next(err);
  }
};

exports.updateProduction = async (req, res, next) => {
  try {
    const prod = await Production.findOne({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!prod) return res.status(404).json({ success: false, message: 'Production record not found.' });
    Object.assign(prod, req.body);
    await prod.save();

    const agg = await Production.aggregate([
      { $match: { order: prod.order, status: 'completed' } },
      { $group: { _id: null, totalGood: { $sum: '$goodPieces' } } },
    ]);
    const order = await Order.findById(prod.order);
    if (order) {
      order.completedPieces = agg[0]?.totalGood || 0;
      await order.save();
    }

    res.json({ success: true, message: 'Production updated.', data: prod });
  } catch (err) {
    next(err);
  }
};

exports.deleteProduction = async (req, res, next) => {
  try {
    const prod = await Production.findOneAndDelete({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!prod) return res.status(404).json({ success: false, message: 'Production record not found.' });
    res.json({ success: true, message: 'Production record deleted.' });
  } catch (err) {
    next(err);
  }
};
