const mongoose = require('mongoose');

const materialConsumptionSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true, uppercase: true, trim: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    production: { type: mongoose.Schema.Types.ObjectId, ref: 'Production', default: null },
    material: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', required: true },
    issuedDate: { type: Date, required: true, default: Date.now },
    quantityIssued: { type: Number, required: true, min: 0.001 },
    actualQuantityUsed: { type: Number, default: 0, min: 0 },
    quantityReturned: { type: Number, default: 0, min: 0 },
    // Automatically computed: Wastage = Issued - ActualUsed - Returned
    remainingQuantity: { type: Number, default: 0 },
    wasteQuantity: { type: Number, default: 0 },
    status: { type: String, enum: ['issued', 'partially_used', 'closed'], default: 'issued' },
    notes: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

materialConsumptionSchema.pre('save', function calcConsumption(next) {
  this.remainingQuantity = Number(
    Math.max(0, this.quantityIssued - this.actualQuantityUsed - this.quantityReturned).toFixed(3)
  );
  this.wasteQuantity =
    this.status === 'closed'
      ? Number((this.quantityIssued - this.actualQuantityUsed - this.quantityReturned).toFixed(3))
      : 0;
  next();
});

materialConsumptionSchema.index({ order: 1, material: 1 });
materialConsumptionSchema.index({ issuedDate: -1 });

module.exports = mongoose.model('MaterialConsumption', materialConsumptionSchema);
