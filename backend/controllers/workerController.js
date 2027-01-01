const { Worker, Attendance, Payment, Production, Order, Design, Counter } = require('../models');
const { logAudit } = require('../services/auditService');

exports.listWorkers = async (req, res, next) => {
  try {
    const { search = '', salaryType = '', status = '', month } = req.query;
    const query = { tenantId: req.user.tenantId };
    if (search.trim()) {
      const rx = { $regex: search.trim(), $options: 'i' };
      query.$or = [{ name: rx }, { mobile: rx }, { workerCode: rx }];
    }
    if (salaryType) query.salaryType = salaryType;
    if (status) query.status = status;

    const now = new Date();
    const targetMonth = month || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const [y, m] = targetMonth.split('-').map(Number);
    const start = new Date(y, m - 1, 1, 0, 0, 0, 0);
    const end = new Date(y, m, 0, 23, 59, 59, 999);

    const workers = await Worker.find(query).sort({ createdAt: -1 }).lean();
    const ids = workers.map((w) => w._id);

    const [attAgg, prodAgg, payAgg] = await Promise.all([
      Attendance.aggregate([
        { $match: { worker: { $in: ids }, date: { $gte: start, $lte: end } } },
        {
          $group: {
            _id: '$worker',
            presentDays: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
            halfDays: { $sum: { $cond: [{ $eq: ['$status', 'half_day'] }, 1, 0] } },
            absentDays: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          },
        },
      ]),
      Production.aggregate([
        { $match: { worker: { $in: ids }, productionDate: { $gte: start, $lte: end }, status: 'completed' } },
        {
          $group: {
            _id: '$worker',
            piecesProduced: { $sum: '$goodPieces' },
            framesProduced: { $sum: { $cond: [{ $gt: ['$framesProduced', 0] }, '$framesProduced', '$goodPieces'] } },
          },
        },
      ]),
      Payment.aggregate([
        { $match: { worker: { $in: ids }, partyType: 'worker', paymentDate: { $gte: start, $lte: end } } },
        {
          $group: {
            _id: { worker: '$worker', cat: '$paymentCategory' },
            total: { $sum: '$amount' },
          },
        },
      ]),
    ]);

    const attMap = Object.fromEntries(attAgg.map((r) => [String(r._id), r]));
    const prodMap = Object.fromEntries(prodAgg.map((r) => [String(r._id), r]));

    const payMap = {};
    for (const r of payAgg) {
      const k = String(r._id.worker);
      if (!payMap[k]) payMap[k] = { salaryPaid: 0, advancePaid: 0 };
      if (r._id.cat === 'salary') payMap[k].salaryPaid += r.total;
      if (r._id.cat === 'worker_advance') payMap[k].advancePaid += r.total;
    }

    const enriched = workers.map((w) => {
      const att = attMap[String(w._id)] || { presentDays: 0, halfDays: 0, absentDays: 0 };
      const prodInfo = prodMap[String(w._id)] || { piecesProduced: 0, framesProduced: 0 };
      const pieces = prodInfo.piecesProduced || 0;
      const frames = Number((prodInfo.framesProduced || 0).toFixed(2));
      const pays = payMap[String(w._id)] || { salaryPaid: 0, advancePaid: 0 };
      const effectiveDays = att.presentDays + att.halfDays * 0.5;

      let estimatedEarned = 0;
      if (w.salaryType === 'monthly') estimatedEarned = w.monthlySalary || 0;
      else if (w.salaryType === 'daily') estimatedEarned = effectiveDays * (w.dailySalary || 0);
      else if (w.salaryType === 'per_piece') estimatedEarned = frames * (w.perPieceRate || 0);

      const remainingSalary = Math.max(0, estimatedEarned - pays.salaryPaid - (w.advanceBalance || 0));

      return {
        ...w,
        month: targetMonth,
        presentDays: att.presentDays,
        halfDays: att.halfDays,
        absentDays: att.absentDays,
        piecesProduced: pieces,
        framesProduced: frames,
        salaryPaidThisMonth: Number(pays.salaryPaid.toFixed(2)),
        advancePaidThisMonth: Number(pays.advancePaid.toFixed(2)),
        estimatedEarned: Number(estimatedEarned.toFixed(2)),
        remainingSalary: Number(remainingSalary.toFixed(2)),
      };
    });

    res.json({ success: true, month: targetMonth, data: enriched });
  } catch (err) {
    next(err);
  }
};

exports.createWorker = async (req, res, next) => {
  try {
    let workerCode = req.body.workerCode;
    if (!workerCode) {
      do {
        const seq = await Counter.getNextSequence(`worker_code_${req.user.tenantId}`);
        workerCode = `WRK-${String(seq).padStart(3, '0')}`;
      } while (await Worker.exists({ tenantId: req.user.tenantId, workerCode }));
    }
    const worker = await Worker.create({ ...req.body, tenantId: req.user.tenantId, workerCode, createdBy: req.user._id });
    await logAudit({ req, action: 'CREATE', module: 'workers', recordId: worker._id, description: `Added worker: ${worker.name}` });
    res.status(201).json({ success: true, message: 'Worker added successfully.', data: worker });
  } catch (err) {
    next(err);
  }
};

exports.updateWorker = async (req, res, next) => {
  try {
    const worker = await Worker.findOneAndUpdate({ _id: req.params.id, tenantId: req.user.tenantId }, req.body, { new: true, runValidators: true });
    if (!worker) return res.status(404).json({ success: false, message: 'Worker not found.' });
    await logAudit({ req, action: 'UPDATE', module: 'workers', recordId: worker._id, description: `Updated worker: ${worker.name}` });
    res.json({ success: true, message: 'Worker updated successfully.', data: worker });
  } catch (err) {
    next(err);
  }
};

exports.deleteWorker = async (req, res, next) => {
  try {
    const worker = await Worker.findOneAndDelete({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!worker) return res.status(404).json({ success: false, message: 'Worker not found.' });
    await logAudit({ req, action: 'DELETE', module: 'workers', recordId: worker._id, description: `Deleted worker: ${worker.name}` });
    res.json({ success: true, message: 'Worker deleted successfully.' });
  } catch (err) {
    next(err);
  }
};

// @route POST /api/workers/attendance
exports.markAttendance = async (req, res, next) => {
  try {
    const { workerId, date, status, checkIn, checkOut, overtimeHours = 0, piecesCompleted = 0, notes = '' } = req.body;
    if (!workerId || !date || !status) {
      return res.status(400).json({ success: false, message: 'Worker, date, and status are required.' });
    }
    const day = new Date(date);
    day.setHours(0, 0, 0, 0);

    const record = await Attendance.findOneAndUpdate(
      { tenantId: req.user.tenantId, worker: workerId, date: day },
      { tenantId: req.user.tenantId, status, checkIn, checkOut, overtimeHours, piecesCompleted, notes, markedBy: req.user._id },
      { upsert: true, new: true, runValidators: true }
    );
    res.json({ success: true, message: 'Attendance marked successfully.', data: record });
  } catch (err) {
    next(err);
  }
};

// @route GET /api/workers/my-attendance?month=YYYY-MM
// Strictly returns ONLY the logged-in worker's OWN attendance (hazri) and monthly working days summary
exports.getMyAttendance = async (req, res, next) => {
  try {
    const tid = req.user.tenantId;
    let worker = null;

    if (req.user.workerRef) {
      worker = await Worker.findOne({ _id: req.user.workerRef, tenantId: tid }).lean();
    }
    if (!worker && req.user.mobile) {
      worker = await Worker.findOne({ mobile: req.user.mobile, tenantId: tid }).lean();
    }
    if (!worker) {
      return res.json({
        success: true,
        linked: false,
        worker: null,
        summary: { presentDays: 0, halfDays: 0, absentDays: 0, leaveDays: 0, workingDays: 0, framesProduced: 0 },
        data: [],
        message: 'Your login is not linked to a worker profile yet. Ask your Admin to link your mobile number.',
      });
    }

    const now = new Date();
    const targetMonth = /^\d{4}-\d{2}$/.test(req.query.month || '')
      ? req.query.month
      : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const [y, m] = targetMonth.split('-').map(Number);
    const start = new Date(y, m - 1, 1, 0, 0, 0, 0);
    const end = new Date(y, m, 0, 23, 59, 59, 999);

    const [records, prodAgg] = await Promise.all([
      Attendance.find({
        tenantId: tid,
        worker: worker._id,
        date: { $gte: start, $lte: end },
      })
        .sort({ date: -1 })
        .lean(),
      Production.aggregate([
        {
          $match: {
            tenantId: tid,
            worker: worker._id,
            productionDate: { $gte: start, $lte: end },
            status: 'completed',
          },
        },
        {
          $group: {
            _id: null,
            frames: { $sum: { $cond: [{ $gt: ['$framesProduced', 0] }, '$framesProduced', '$goodPieces'] } },
          },
        },
      ]),
    ]);

    let presentDays = 0;
    let halfDays = 0;
    let absentDays = 0;
    let leaveDays = 0;
    for (const r of records) {
      if (r.status === 'present') presentDays += 1;
      else if (r.status === 'half_day') halfDays += 1;
      else if (r.status === 'absent') absentDays += 1;
      else if (r.status === 'leave') leaveDays += 1;
    }

    const workingDays = Number((presentDays + halfDays * 0.5).toFixed(1));
    const framesProduced = Number((prodAgg[0]?.frames || 0).toFixed(2));

    res.json({
      success: true,
      linked: true,
      month: targetMonth,
      worker: {
        name: worker.name,
        workerCode: worker.workerCode,
        skillRole: worker.skillRole,
        salaryType: worker.salaryType,
      },
      summary: {
        presentDays,
        halfDays,
        absentDays,
        leaveDays,
        workingDays,
        totalMarked: records.length,
        framesProduced,
      },
      data: records,
    });
  } catch (err) {
    next(err);
  }
};

// @route GET /api/workers/:id/attendance
exports.getWorkerAttendance = async (req, res, next) => {
  try {
    const records = await Attendance.find({ tenantId: req.user.tenantId, worker: req.params.id }).sort({ date: -1 }).limit(60).lean();
    res.json({ success: true, data: records });
  } catch (err) {
    next(err);
  }
};

// @route GET /api/workers/:id/daily-production?month=YYYY-MM
exports.getWorkerDailyProduction = async (req, res, next) => {
  try {
    const worker = await Worker.findOne({ _id: req.params.id, tenantId: req.user.tenantId }).lean();
    if (!worker) return res.status(404).json({ success: false, message: 'Worker not found.' });

    const { month } = req.query;
    const query = { tenantId: req.user.tenantId, worker: worker._id };
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      const [y, m] = month.split('-').map(Number);
      query.productionDate = {
        $gte: new Date(y, m - 1, 1, 0, 0, 0, 0),
        $lte: new Date(y, m, 0, 23, 59, 59, 999),
      };
    }

    const records = await Production.find(query)
      .populate('order', 'orderNumber totalPieces completedPieces')
      .populate('design', 'designName designCode stitchCount')
      .populate('machine', 'machineName machineNumber')
      .sort({ productionDate: -1, createdAt: -1 })
      .lean();

    // Build day-wise summary & overall totals (focused on machine Frames e.g. 4, 3.5 — no rejected pcs)
    const dayMap = {};
    let totalFrames = 0, totalStitches = 0, totalWastage = 0, totalFabric = 0, totalThread = 0;

    const enriched = records.map((r) => {
      const frames = Number(r.framesProduced > 0 ? r.framesProduced : r.goodPieces || 0);
      const dayKey = new Date(r.productionDate).toISOString().slice(0, 10);
      if (!dayMap[dayKey]) {
        dayMap[dayKey] = { date: dayKey, shifts: 0, frames: 0, stitches: 0, wastage: 0 };
      }
      dayMap[dayKey].shifts += 1;
      dayMap[dayKey].frames = Number((dayMap[dayKey].frames + frames).toFixed(2));
      dayMap[dayKey].stitches += r.totalStitchCount || 0;
      dayMap[dayKey].wastage = Number((dayMap[dayKey].wastage + (r.wastageQty || 0)).toFixed(2));

      totalFrames += frames;
      totalStitches += r.totalStitchCount || 0;
      totalWastage += r.wastageQty || 0;
      totalFabric += r.fabricUsed || 0;
      totalThread += r.threadUsed || 0;

      const earning = worker.salaryType === 'per_piece' ? Number((frames * (worker.perPieceRate || 0)).toFixed(2)) : 0;
      return { ...r, frames, earning };
    });

    const dailySummary = Object.values(dayMap).sort((a, b) => (a.date < b.date ? 1 : -1));
    const activeDays = dailySummary.length;

    res.json({
      success: true,
      worker,
      summary: {
        totalShifts: records.length,
        activeDays,
        totalFrames: Number(totalFrames.toFixed(2)),
        totalStitches,
        totalWastage: Number(totalWastage.toFixed(2)),
        totalFabric: Number(totalFabric.toFixed(2)),
        totalThread: Number(totalThread.toFixed(2)),
        avgFramesPerDay: activeDays > 0 ? Number((totalFrames / activeDays).toFixed(2)) : 0,
        perPieceEarned: worker.salaryType === 'per_piece' ? Number((totalFrames * (worker.perPieceRate || 0)).toFixed(2)) : 0,
      },
      dailySummary,
      records: enriched,
    });
  } catch (err) {
    next(err);
  }
};

// @route POST /api/workers/:id/daily-production
exports.addWorkerDailyProduction = async (req, res, next) => {
  try {
    const worker = await Worker.findOne({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!worker) return res.status(404).json({ success: false, message: 'Worker not found.' });

    const { order: orderId, machine, productionDate = new Date(), shift = 'day', startTime = '09:00', endTime = '18:00', framesProduced, piecesProduced, fabricUsed = 0, threadUsed = 0, wastageQty = 0, status = 'completed', notes = '' } = req.body;
    const rawFrames = framesProduced !== undefined ? framesProduced : piecesProduced;
    if (!orderId || !machine || rawFrames === undefined || rawFrames === '') {
      return res.status(400).json({ success: false, message: 'Order, machine, and frames produced are required.' });
    }

    const order = await Order.findOne({ _id: orderId, tenantId: req.user.tenantId });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
    const design = await Design.findById(order.design);

    const frames = Number(rawFrames) || 0;
    const totalStitchCount = Math.round(frames * (design?.stitchCount || 0));

    const prod = await Production.create({
      tenantId: req.user.tenantId,
      order: order._id,
      design: order.design,
      machine,
      worker: worker._id,
      productionDate,
      shift,
      startTime,
      endTime,
      framesProduced: frames,
      piecesProduced: frames,
      rejectedPieces: 0,
      totalStitchCount,
      fabricUsed: Number(fabricUsed) || 0,
      threadUsed: Number(threadUsed) || 0,
      wastageQty: Number(wastageQty) || 0,
      status,
      notes,
      createdBy: req.user._id,
    });

    // Keep Order completedPieces synced
    const agg = await Production.aggregate([
      { $match: { order: order._id, status: 'completed' } },
      { $group: { _id: null, totalGood: { $sum: '$goodPieces' } } },
    ]);
    order.completedPieces = Number((agg[0]?.totalGood || 0).toFixed(2));
    if (order.completedPieces >= order.totalPieces && order.status !== 'Delivered') order.status = 'Completed';
    else if (order.status === 'Pending' && order.completedPieces > 0) order.status = 'Processing';
    await order.save();

    await logAudit({
      req,
      action: 'CREATE',
      module: 'workers',
      recordId: prod._id,
      description: `Logged daily production for ${worker.name}: ${frames} frame(s) (${order.orderNumber})`,
    });

    res.status(201).json({ success: true, message: `Added ${frames} frame(s) production!`, data: prod });
  } catch (err) {
    next(err);
  }
};
