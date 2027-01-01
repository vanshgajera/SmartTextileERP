const { Expense } = require('../models');
const { logAudit } = require('../services/auditService');

exports.listExpenses = async (req, res, next) => {
  try {
    const { category = '', search = '', startDate = '', endDate = '' } = req.query;
    const tid = req.user.tenantId;
    const query = { tenantId: tid };
    if (category) query.category = category;
    if (search.trim()) query.title = { $regex: search.trim(), $options: 'i' };
    if (startDate || endDate) {
      query.expenseDate = {};
      if (startDate) query.expenseDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.expenseDate.$lte = end;
      }
    }

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const yearStart = new Date(now.getFullYear(), 0, 1);

    const [records, dailyAgg, monthlyAgg, yearlyAgg] = await Promise.all([
      Expense.find(query).sort({ expenseDate: -1 }).lean(),
      Expense.aggregate([{ $match: { tenantId: tid, expenseDate: { $gte: todayStart } } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
      Expense.aggregate([{ $match: { tenantId: tid, expenseDate: { $gte: monthStart } } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
      Expense.aggregate([{ $match: { tenantId: tid, expenseDate: { $gte: yearStart } } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
    ]);

    res.json({
      success: true,
      summary: {
        dailyTotal: Number((dailyAgg[0]?.total || 0).toFixed(2)),
        monthlyTotal: Number((monthlyAgg[0]?.total || 0).toFixed(2)),
        yearlyTotal: Number((yearlyAgg[0]?.total || 0).toFixed(2)),
      },
      data: records,
    });
  } catch (err) {
    next(err);
  }
};

exports.createExpense = async (req, res, next) => {
  try {
    const isMaterial = ['thread_purchase', 'fabric_purchase'].includes(req.body.category);
    const expense = await Expense.create({
      ...req.body,
      tenantId: req.user.tenantId,
      isCostOfMaterial: req.body.isCostOfMaterial !== undefined ? req.body.isCostOfMaterial : isMaterial,
      createdBy: req.user._id,
    });
    await logAudit({ req, action: 'CREATE', module: 'expenses', recordId: expense._id, description: `Added expense: ${expense.title} (₹${expense.amount})` });
    res.status(201).json({ success: true, message: 'Expense added successfully.', data: expense });
  } catch (err) {
    next(err);
  }
};

exports.updateExpense = async (req, res, next) => {
  try {
    const expense = await Expense.findOneAndUpdate({ _id: req.params.id, tenantId: req.user.tenantId }, req.body, { new: true, runValidators: true });
    if (!expense) return res.status(404).json({ success: false, message: 'Expense not found.' });
    res.json({ success: true, message: 'Expense updated successfully.', data: expense });
  } catch (err) {
    next(err);
  }
};

exports.deleteExpense = async (req, res, next) => {
  try {
    const expense = await Expense.findOneAndDelete({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!expense) return res.status(404).json({ success: false, message: 'Expense not found.' });
    res.json({ success: true, message: 'Expense deleted successfully.' });
  } catch (err) {
    next(err);
  }
};
