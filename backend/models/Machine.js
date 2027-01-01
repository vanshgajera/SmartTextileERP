const mongoose = require('mongoose');

const maintenanceLogSchema = new mongoose.Schema(
  {
    date: { type: Date, required: true, default: Date.now },
    description: { type: String, required: true, trim: true },
    cost: { type: Number, default: 0, min: 0 },
    technicianName: { type: String, trim: true, default: '' },
    expenseRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Expense', default: null },
  },
  { _id: true }
);

const machineSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true, uppercase: true, trim: true },
    machineName: { type: String, required: [true, 'Machine name is required'], trim: true },
    machineNumber: { type: String, required: [true, 'Machine number is required'], trim: true, uppercase: true },
    machineType: {
      type: String,
      required: true,
      enum: ['multi_head', 'single_head', 'schiffli', 'cording', 'sequin', 'laser_cut', 'other'],
      default: 'multi_head',
    },
    headCount: { type: Number, default: 12, min: 1 },
    numberOfNeedles: { type: Number, required: true, default: 9, min: 1 },
    dailyCapacityStitches: { type: Number, default: 250000, min: 0 },
    dailyCapacityPieces: { type: Number, default: 100, min: 0 },
    installationDate: { type: Date, default: Date.now },
    lastMaintenanceDate: { type: Date, default: null },
    nextMaintenanceDate: { type: Date, default: null },
    status: {
      type: String,
      enum: ['active', 'idle', 'maintenance', 'breakdown', 'retired'],
      default: 'active',
    },
    totalMaintenanceCost: { type: Number, default: 0, min: 0 },
    maintenanceLogs: [maintenanceLogSchema],
    notes: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

machineSchema.index({ tenantId: 1, machineNumber: 1 }, { unique: true });
machineSchema.index({ status: 1, machineType: 1 });

module.exports = mongoose.model('Machine', machineSchema);
