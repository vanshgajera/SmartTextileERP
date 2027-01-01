const mongoose = require('mongoose');

// Unified Material model covering Fabric/Kapad, Thread, Zari, Needles & Other Raw Materials
const materialSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true, uppercase: true, trim: true },
    sku: { type: String, trim: true, uppercase: true },
    category: {
      type: String,
      required: true,
      enum: ['fabric', 'thread', 'zari', 'needle', 'other'],
    },
    name: { type: String, required: [true, 'Material name is required'], trim: true },
    // Fabric-specific fields
    fabricType: { type: String, trim: true, default: '' },
    fabricQuality: { type: String, trim: true, default: '' },
    widthInches: { type: Number, default: 0, min: 0 },
    // Thread/raw-material-specific fields
    brand: { type: String, trim: true, default: '' },
    color: { type: String, trim: true, default: '' },
    colorHex: { type: String, trim: true, default: '' },
    hsnCode: { type: String, trim: true, default: '' },
    defaultGstRate: { type: Number, default: 5, min: 0, max: 28 },
    unit: {
      type: String,
      required: true,
      enum: ['meter', 'kg', 'piece', 'cone', 'spool', 'box', 'pack'],
      default: 'meter',
    },
    // Stock ledger balances (maintained atomically with InventoryTransaction)
    // Available Stock = Opening + Purchased + Returned - Issued
    openingStock: { type: Number, default: 0, min: 0 },
    purchasedQty: { type: Number, default: 0, min: 0 },
    returnedQty: { type: Number, default: 0, min: 0 },
    issuedQty: { type: Number, default: 0, min: 0 },
    usedQty: { type: Number, default: 0, min: 0 },
    wastageQty: { type: Number, default: 0, min: 0 },
    availableStock: { type: Number, default: 0 },
    minimumStockAlert: { type: Number, default: 10, min: 0 },
    purchaseRate: { type: Number, default: 0, min: 0 },
    stockValue: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    notes: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// Always recompute availableStock and stockValue consistently before save
materialSchema.pre('save', function calcStock(next) {
  this.availableStock = Number(
    (this.openingStock + this.purchasedQty + this.returnedQty - this.issuedQty).toFixed(3)
  );
  this.stockValue = Number((Math.max(0, this.availableStock) * this.purchaseRate).toFixed(2));
  next();
});

materialSchema.index({ tenantId: 1, sku: 1 }, { unique: true, sparse: true });
materialSchema.index({ category: 1, isActive: 1 });
materialSchema.index({ name: 'text', color: 'text', brand: 'text', sku: 'text' });

module.exports = mongoose.model('Material', materialSchema);
