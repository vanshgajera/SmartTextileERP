const { Machine, Production, Expense } = require('../models');
const { logAudit } = require('../services/auditService');

exports.listMachines = async (req, res, next) => {
  try {
    const { search = '', status = '', machineType = '' } = req.query;
    const query = { tenantId: req.user.tenantId };
    if (search.trim()) {
      const rx = { $regex: search.trim(), $options: 'i' };
      query.$or = [{ machineName: rx }, { machineNumber: rx }];
    }
    if (status) query.status = status;
    if (machineType) query.machineType = machineType;

    const machines = await Machine.find(query).sort({ machineNumber: 1 }).lean();
    const ids = machines.map((m) => m._id);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [totalProdAgg, todayProdAgg] = await Promise.all([
      Production.aggregate([
        { $match: { machine: { $in: ids }, status: 'completed' } },
        { $group: { _id: '$machine', totalPieces: { $sum: '$goodPieces' }, totalStitches: { $sum: '$totalStitchCount' } } },
      ]),
      Production.aggregate([
        { $match: { machine: { $in: ids }, productionDate: { $gte: today } } },
        { $group: { _id: '$machine', todayPieces: { $sum: '$goodPieces' } } },
      ]),
    ]);

    const tMap = Object.fromEntries(totalProdAgg.map((r) => [String(r._id), r]));
    const dMap = Object.fromEntries(todayProdAgg.map((r) => [String(r._id), r.todayPieces]));

    const enriched = machines.map((m) => ({
      ...m,
      dailyProduction: dMap[String(m._id)] || 0,
      totalPiecesProduced: tMap[String(m._id)]?.totalPieces || 0,
      totalStitchesProduced: tMap[String(m._id)]?.totalStitches || 0,
    }));

    res.json({ success: true, data: enriched });
  } catch (err) {
    next(err);
  }
};

exports.createMachine = async (req, res, next) => {
  try {
    const machine = await Machine.create({ ...req.body, tenantId: req.user.tenantId, createdBy: req.user._id });
    await logAudit({ req, action: 'CREATE', module: 'machines', recordId: machine._id, description: `Added machine: ${machine.machineNumber}` });
    res.status(201).json({ success: true, message: 'Machine added successfully.', data: machine });
  } catch (err) {
    next(err);
  }
};

exports.updateMachine = async (req, res, next) => {
  try {
    const machine = await Machine.findOneAndUpdate({ _id: req.params.id, tenantId: req.user.tenantId }, req.body, { new: true, runValidators: true });
    if (!machine) return res.status(404).json({ success: false, message: 'Machine not found.' });
    await logAudit({ req, action: 'UPDATE', module: 'machines', recordId: machine._id, description: `Updated machine: ${machine.machineNumber}` });
    res.json({ success: true, message: 'Machine updated successfully.', data: machine });
  } catch (err) {
    next(err);
  }
};

exports.addMaintenance = async (req, res, next) => {
  try {
    const { date, description, cost = 0, technicianName = '', recordExpense = true } = req.body;
    const machine = await Machine.findOne({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!machine) return res.status(404).json({ success: false, message: 'Machine not found.' });

    let expenseRef = null;
    if (recordExpense && Number(cost) > 0) {
      const exp = await Expense.create({
        tenantId: req.user.tenantId,
        category: 'machine_repair',
        title: `Repair: ${machine.machineName} (${machine.machineNumber}) - ${description}`,
        amount: Number(cost),
        expenseDate: date || new Date(),
        linkedMachine: machine._id,
        isCostOfMaterial: false,
        createdBy: req.user._id,
      });
      expenseRef = exp._id;
    }

    machine.maintenanceLogs.push({ date: date || new Date(), description, cost: Number(cost), technicianName, expenseRef });
    machine.lastMaintenanceDate = date || new Date();
    machine.totalMaintenanceCost = machine.maintenanceLogs.reduce((s, l) => s + (l.cost || 0), 0);
    await machine.save();

    res.status(201).json({ success: true, message: 'Maintenance record added.', data: machine });
  } catch (err) {
    next(err);
  }
};

exports.deleteMachine = async (req, res, next) => {
  try {
    const machine = await Machine.findOneAndDelete({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!machine) return res.status(404).json({ success: false, message: 'Machine not found.' });
    await logAudit({ req, action: 'DELETE', module: 'machines', recordId: machine._id, description: `Deleted machine: ${machine.machineNumber}` });
    res.json({ success: true, message: 'Machine deleted successfully.' });
  } catch (err) {
    next(err);
  }
};
