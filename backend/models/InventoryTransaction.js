const mongoose = require('mongoose');

const inventoryTransactionSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true, uppercase: true, trim: true },
    material: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', required: true },
    transactionType: {
      type: String,
      required: true,
      enum: ['opening', 'purchase', 'issue', 'usage', 'return', 'wastage', 'adjustment'],
    },
    quantity: { type: Number, required: true },
    rate: { type: Number, default: 0, min: 0 },
    totalValue: { type: Number, default: 0 },
    balanceAfter: { type: Number, required: true },
    referenceModel: {
      type: String,
      enum: ['Purchase', 'Order', 'Production', 'MaterialConsumption', 'Manual', 'Seed'],
      default: 'Manual',
    },
    referenceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    notes: { type: String, trim: true, default: '' },
    transactionDate: { type: Date, default: Date.now },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

inventoryTransactionSchema.index({ material: 1, transactionDate: -1 });
inventoryTransactionSchema.index({ transactionType: 1, transactionDate: -1 });

module.exports = mongoose.model('InventoryTransaction', inventoryTransactionSchema);
