const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true, uppercase: true, trim: true },
    worker: { type: mongoose.Schema.Types.ObjectId, ref: 'Worker', required: true },
    date: { type: Date, required: true },
    status: {
      type: String,
      enum: ['present', 'absent', 'half_day', 'leave', 'holiday'],
      required: true,
      default: 'present',
    },
    checkIn: { type: String, default: '09:00' },
    checkOut: { type: String, default: '18:00' },
    overtimeHours: { type: Number, default: 0, min: 0 },
    piecesCompleted: { type: Number, default: 0, min: 0 },
    notes: { type: String, trim: true, default: '' },
    markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

attendanceSchema.index({ worker: 1, date: 1 }, { unique: true });
attendanceSchema.index({ date: -1 });

module.exports = mongoose.model('Attendance', attendanceSchema);
