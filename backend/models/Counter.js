const mongoose = require('mongoose');

// Atomic sequence counter for Invoice, Order, Purchase, Payment, Credit/Debit Note numbers
const counterSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    seq: { type: Number, default: 0 },
  },
  { timestamps: true }
);

counterSchema.statics.getNextSequence = async function getNextSequence(key, session = null) {
  const opts = { new: true, upsert: true };
  if (session) opts.session = session;
  const doc = await this.findOneAndUpdate({ key }, { $inc: { seq: 1 } }, opts);
  return doc.seq;
};

module.exports = mongoose.model('Counter', counterSchema);
