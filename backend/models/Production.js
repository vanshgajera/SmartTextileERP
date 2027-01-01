const mongoose = require('mongoose');

const productionSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true, uppercase: true, trim: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    design: { type: mongoose.Schema.Types.ObjectId, ref: 'Design', required: true },
    machine: { type: mongoose.Schema.Types.ObjectId, ref: 'Machine', required: true },
    worker: { type: mongoose.Schema.Types.ObjectId, ref: 'Worker', required: true },
    productionDate: { type: Date, required: true, default: Date.now },
    shift: { type: String, enum: ['day', 'night', 'general'], default: 'day' },
    startTime: { type: String, required: true, default: '09:00' },
    endTime: { type: String, required: true, default: '18:00' },
    durationMinutes: { type: Number, default: 0, min: 0 },
    framesProduced: { type: Number, default: 0, min: 0 }, // supports decimals e.g. 3.5, 4, 2.5 frames
    piecesProduced: { type: Number, required: true, min: 0 },
    rejectedPieces: { type: Number, default: 0, min: 0 },
    goodPieces: { type: Number, default: 0, min: 0 },
    totalStitchCount: { type: Number, default: 0, min: 0 },
    fabricUsed: { type: Number, default: 0, min: 0 },
    threadUsed: { type: Number, default: 0, min: 0 },
    wastageQty: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['scheduled', 'in_progress', 'completed', 'paused', 'rejected'],
      default: 'in_progress',
    },
    notes: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

productionSchema.pre('save', function calcProduction(next) {
  this.goodPieces = Math.max(0, this.piecesProduced - this.rejectedPieces);
  next();
});

productionSchema.index({ productionDate: -1, status: 1 });
productionSchema.index({ order: 1, machine: 1, worker: 1 });

module.exports = mongoose.model('Production', productionSchema);
