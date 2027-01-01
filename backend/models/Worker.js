const mongoose = require('mongoose');

const workerSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true, uppercase: true, trim: true },
    workerCode: { type: String, trim: true, uppercase: true },
    name: { type: String, required: [true, 'Worker name is required'], trim: true, maxlength: 120 },
    mobile: { type: String, required: [true, 'Mobile number is required'], trim: true },
    address: { type: String, trim: true, default: '' },
    skillRole: {
      type: String,
      enum: ['operator', 'helper', 'master', 'designer', 'finishing', 'supervisor'],
      default: 'operator',
    },
    joiningDate: { type: Date, required: true, default: Date.now },
    salaryType: {
      type: String,
      enum: ['monthly', 'daily', 'per_piece'],
      required: true,
      default: 'monthly',
    },
    monthlySalary: { type: Number, default: 0, min: 0 },
    dailySalary: { type: Number, default: 0, min: 0 },
    perPieceRate: { type: Number, default: 0, min: 0 },
    advanceBalance: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['active', 'inactive', 'on_leave'], default: 'active' },
    notes: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

workerSchema.index({ tenantId: 1, workerCode: 1 }, { unique: true, sparse: true });
workerSchema.index({ name: 'text', mobile: 'text', workerCode: 'text' });
workerSchema.index({ status: 1, salaryType: 1 });

module.exports = mongoose.model('Worker', workerSchema);
