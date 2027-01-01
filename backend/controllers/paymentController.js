const { Payment, Invoice, Purchase, Worker, Counter, Expense } = require('../models');
const { getFinancialYear, round2 } = require('../services/calculationService');
const { logAudit } = require('../services/auditService');

exports.listPayments = async (req, res, next) => {
  try {
    const { partyType = '', paymentMode = '' } = req.query;
    const query = { tenantId: req.user.tenantId };
    if (partyType) query.partyType = partyType;
    if (paymentMode) query.paymentMode = paymentMode;

    const data = await Payment.find(query)
      .populate('customer', 'name')
      .populate('supplier', 'name')
      .populate('worker', 'name workerCode')
      .populate('invoice', 'invoiceNumber grandTotal remainingBalance')
      .populate('purchase', 'purchaseNumber grandTotal pendingAmount')
      .sort({ paymentDate: -1 })
      .lean();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

exports.createPayment = async (req, res, next) => {
  try {
    const { partyType, paymentCategory, customer, supplier, worker, invoice, order, purchase, amount, paymentMode, referenceNumber = '', paymentDate = new Date(), salaryMonth = '', notes = '' } = req.body;
    const amt = Number(amount) || 0;
    if (amt <= 0) return res.status(400).json({ success: false, message: 'Amount must be greater than zero.' });

    const fy = getFinancialYear(paymentDate);
    let paymentNumber = '';
    do {
      const seq = await Counter.getNextSequence(`payment_${req.user.tenantId}_${fy}`);
      paymentNumber = `PAY-${fy}-${String(seq).padStart(3, '0')}`;
    } while (await Payment.exists({ tenantId: req.user.tenantId, paymentNumber }));
    const direction = partyType === 'customer' ? 'in' : 'out';

    const payment = await Payment.create({
      tenantId: req.user.tenantId,
      paymentNumber,
      partyType,
      direction,
      paymentCategory: paymentCategory || (partyType === 'customer' ? 'invoice_payment' : partyType === 'supplier' ? 'purchase_payment' : 'salary'),
      customer: customer || null,
      supplier: supplier || null,
      worker: worker || null,
      invoice: invoice || null,
      order: order || null,
      purchase: purchase || null,
      amount: amt,
      paymentMode,
      referenceNumber,
      paymentDate,
      salaryMonth,
      notes,
      createdBy: req.user._id,
    });

    // Sync balances
    if (partyType === 'customer' && invoice) {
      const inv = await Invoice.findById(invoice);
      if (inv && inv.status !== 'cancelled') {
        inv.paidAmount = round2(inv.paidAmount + amt);
        inv.remainingBalance = Math.max(0, round2(inv.grandTotal - inv.paidAmount));
        inv.status = inv.remainingBalance === 0 ? 'paid' : 'partial';
        inv.auditHistory.push({ action: 'payment', note: `Received ₹${amt} via ${paymentMode} (${paymentNumber})`, performedBy: req.user._id });
        await inv.save();
      }
    }

    if (partyType === 'supplier' && purchase) {
      const pur = await Purchase.findById(purchase);
      if (pur) {
        pur.paidAmount = round2(pur.paidAmount + amt);
        pur.pendingAmount = Math.max(0, round2(pur.grandTotal - pur.paidAmount));
        pur.paymentStatus = pur.pendingAmount === 0 ? 'paid' : 'partial';
        await pur.save();
      }
    }

    if (partyType === 'worker' && worker) {
      const w = await Worker.findById(worker);
      if (w) {
        if (payment.paymentCategory === 'worker_advance') {
          w.advanceBalance = round2((w.advanceBalance || 0) + amt);
          await w.save();
        } else if (payment.paymentCategory === 'salary') {
          // Record operating expense so P&L automatically includes worker salaries
          await Expense.create({
            tenantId: req.user.tenantId,
            category: 'worker_salary',
            title: `Salary: ${w.name} (${salaryMonth || 'Current'})`,
            amount: amt,
            expenseDate: paymentDate,
            paymentMode,
            referenceNumber,
            linkedPayment: payment._id,
            isCostOfMaterial: false,
            createdBy: req.user._id,
          });
        }
      }
    }

    await logAudit({ req, action: 'CREATE', module: 'payments', recordId: payment._id, description: `Recorded ${paymentNumber} (₹${amt} ${partyType})` });
    res.status(201).json({ success: true, message: 'Payment recorded successfully.', data: payment });
  } catch (err) {
    next(err);
  }
};

exports.deletePayment = async (req, res, next) => {
  try {
    const payment = await Payment.findOne({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!payment) return res.status(404).json({ success: false, message: 'Payment not found.' });

    if (payment.partyType === 'customer' && payment.invoice) {
      const inv = await Invoice.findById(payment.invoice);
      if (inv && inv.status !== 'cancelled') {
        inv.paidAmount = Math.max(0, round2(inv.paidAmount - payment.amount));
        inv.remainingBalance = Math.max(0, round2(inv.grandTotal - inv.paidAmount));
        inv.status = inv.remainingBalance === 0 ? 'paid' : inv.paidAmount > 0 ? 'partial' : 'unpaid';
        await inv.save();
      }
    }
    if (payment.partyType === 'supplier' && payment.purchase) {
      const pur = await Purchase.findById(payment.purchase);
      if (pur) {
        pur.paidAmount = Math.max(0, round2(pur.paidAmount - payment.amount));
        pur.pendingAmount = Math.max(0, round2(pur.grandTotal - pur.paidAmount));
        pur.paymentStatus = pur.pendingAmount === 0 ? 'paid' : pur.paidAmount > 0 ? 'partial' : 'unpaid';
        await pur.save();
      }
    }
    if (payment.linkedPayment) {
      await Expense.deleteOne({ linkedPayment: payment._id });
    }
    await Payment.findOneAndDelete({ _id: req.params.id, tenantId: req.user.tenantId });
    res.json({ success: true, message: 'Payment deleted and balances updated.' });
  } catch (err) {
    next(err);
  }
};
