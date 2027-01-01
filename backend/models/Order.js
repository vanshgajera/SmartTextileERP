const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true, uppercase: true, trim: true },
    orderNumber: { type: String, required: true, trim: true, uppercase: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    orderDate: { type: Date, required: true, default: Date.now },
    deliveryDate: { type: Date, required: true },
    design: { type: mongoose.Schema.Types.ObjectId, ref: 'Design', required: true },
    fabricMaterial: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', default: null },
    fabricDetails: { type: String, trim: true, default: '' },
    totalPieces: { type: Number, required: true, min: 1 },
    completedPieces: { type: Number, default: 0, min: 0 },
    ratePerPiece: { type: Number, required: true, min: 0 },
    totalStitchCount: { type: Number, default: 0, min: 0 },
    threadRequirement: { type: Number, default: 0, min: 0 },
    threadUnit: { type: String, default: 'meter' },
    totalAmount: { type: Number, required: true, min: 0 },
    advancePayment: { type: Number, default: 0, min: 0 },
    remainingPayment: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['Pending', 'Processing', 'Completed', 'Delivered', 'Cancelled'],
      default: 'Pending',
    },
    priority: { type: String, enum: ['low', 'normal', 'high', 'urgent'], default: 'normal' },
    notes: { type: String, trim: true, default: '' },
    isInvoiced: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

orderSchema.pre('save', function calcOrder(next) {
  this.totalAmount = Number((this.totalPieces * this.ratePerPiece).toFixed(2));
  this.remainingPayment = Number(Math.max(0, this.totalAmount - this.advancePayment).toFixed(2));
  next();
});

orderSchema.index({ tenantId: 1, orderNumber: 1 }, { unique: true });
orderSchema.index({ customer: 1, orderDate: -1 });
orderSchema.index({ status: 1, deliveryDate: 1 });

module.exports = mongoose.model('Order', orderSchema);
