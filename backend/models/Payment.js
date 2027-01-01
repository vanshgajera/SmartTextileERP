const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true, uppercase: true, trim: true },
    paymentNumber: { type: String, required: true, trim: true, uppercase: true },
    partyType: {
      type: String,
      required: true,
      enum: ['customer', 'supplier', 'worker'],
    },
    direction: {
      type: String,
      required: true,
      enum: ['in', 'out'], // customer = in, supplier/worker = out
    },
    paymentCategory: {
      type: String,
      enum: ['invoice_payment', 'order_advance', 'purchase_payment', 'salary', 'worker_advance', 'other'],
      default: 'invoice_payment',
    },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', default: null },
    worker: { type: mongoose.Schema.Types.ObjectId, ref: 'Worker', default: null },
    invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
    purchase: { type: mongoose.Schema.Types.ObjectId, ref: 'Purchase', default: null },
    amount: { type: Number, required: true, min: 0.01 },
    paymentMode: {
      type: String,
      required: true,
      enum: ['cash', 'upi', 'bank_transfer', 'cheque'],
      default: 'bank_transfer',
    },
    referenceNumber: { type: String, trim: true, default: '' },
    paymentDate: { type: Date, required: true, default: Date.now },
    salaryMonth: { type: String, default: '' }, // YYYY-MM for worker salary tracking
    notes: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

paymentSchema.index({ tenantId: 1, paymentNumber: 1 }, { unique: true });
paymentSchema.index({ partyType: 1, paymentDate: -1 });
paymentSchema.index({ invoice: 1 });
paymentSchema.index({ customer: 1, paymentDate: -1 });
paymentSchema.index({ supplier: 1, paymentDate: -1 });
paymentSchema.index({ worker: 1, paymentDate: -1 });

module.exports = mongoose.model('Payment', paymentSchema);
