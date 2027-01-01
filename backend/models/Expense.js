const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true, uppercase: true, trim: true },
    category: {
      type: String,
      required: true,
      enum: [
        'electricity',
        'worker_salary',
        'machine_repair',
        'rent',
        'transport',
        'thread_purchase',
        'fabric_purchase',
        'other',
      ],
    },
    title: { type: String, required: [true, 'Expense title is required'], trim: true },
    amount: { type: Number, required: true, min: 0.01 },
    expenseDate: { type: Date, required: true, default: Date.now },
    paymentMode: {
      type: String,
      enum: ['cash', 'upi', 'bank_transfer', 'cheque'],
      default: 'cash',
    },
    referenceNumber: { type: String, trim: true, default: '' },
    // Track links to avoid double-counting material costs or salaries in P&L
    linkedPurchase: { type: mongoose.Schema.Types.ObjectId, ref: 'Purchase', default: null },
    linkedPayment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', default: null },
    linkedMachine: { type: mongoose.Schema.Types.ObjectId, ref: 'Machine', default: null },
    isCostOfMaterial: { type: Boolean, default: false },
    receiptAttachment: { type: String, default: '' },
    notes: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

expenseSchema.index({ expenseDate: -1, category: 1 });
expenseSchema.index({ isCostOfMaterial: 1, expenseDate: -1 });

module.exports = mongoose.model('Expense', expenseSchema);
