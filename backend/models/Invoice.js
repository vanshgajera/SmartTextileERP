const mongoose = require('mongoose');

const invoiceItemSchema = new mongoose.Schema(
  {
    description: { type: String, required: true, trim: true },
    hsnSacCode: { type: String, required: true, trim: true, default: '998821' },
    quantity: { type: Number, required: true, min: 0.001 },
    unit: { type: String, required: true, default: 'PCS' },
    rate: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    discountAmount: { type: Number, default: 0, min: 0 },
    taxableAmount: { type: Number, required: true, min: 0 },
    gstRate: { type: Number, required: true, min: 0, max: 28 },
    cgst: { type: Number, default: 0, min: 0 },
    sgst: { type: Number, default: 0, min: 0 },
    igst: { type: Number, default: 0, min: 0 },
    finalAmount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const invoiceAuditSchema = new mongoose.Schema(
  {
    action: { type: String, required: true, enum: ['created', 'edited', 'cancelled', 'payment', 'credit_note', 'debit_note'] },
    note: { type: String, default: '' },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    performedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true, uppercase: true, trim: true },
    documentType: {
      type: String,
      enum: ['tax_invoice', 'credit_note', 'debit_note'],
      default: 'tax_invoice',
    },
    originalInvoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null },
    invoiceNumber: { type: String, required: true, trim: true, uppercase: true },
    invoiceDate: { type: Date, required: true, default: Date.now },
    challanNo: { type: String, trim: true, default: '' },
    challanDate: { type: Date, default: null },
    eWayBillNo: { type: String, trim: true, default: '' },
    transport: { type: String, trim: true, default: '' },
    transportId: { type: String, trim: true, default: '' },
    copyLabel: { type: String, trim: true, default: 'ORIGINAL FOR RECIPIENT' },
    month: { type: Number, required: true, min: 1, max: 12 },
    year: { type: Number, required: true },
    financialYear: { type: String, required: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    // Snapshot of company and customer details at time of billing for legal immutability
    companySnapshot: {
      companyName: String,
      tagline: String,
      website: String,
      upiId: String,
      logo: String,
      address: String,
      city: String,
      state: String,
      stateCode: String,
      pincode: String,
      gstin: String,
      panNumber: String,
      mobile: String,
      email: String,
      bankName: String,
      branchName: String,
      accountNumber: String,
      ifscCode: String,
      termsAndConditions: String,
    },
    customerSnapshot: {
      name: String,
      gstin: String,
      billingAddress: String,
      shippingAddress: String,
      state: String,
      stateCode: String,
      mobile: String,
    },
    isInterstate: { type: Boolean, default: false },
    paymentTerms: { type: String, default: 'Net 30 Days' },
    items: { type: [invoiceItemSchema], validate: (v) => v.length > 0 },
    subtotal: { type: Number, required: true, min: 0 },
    totalDiscount: { type: Number, default: 0, min: 0 },
    taxableValue: { type: Number, required: true, min: 0 },
    totalCgst: { type: Number, default: 0, min: 0 },
    totalSgst: { type: Number, default: 0, min: 0 },
    totalIgst: { type: Number, default: 0, min: 0 },
    roundOff: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    amountInWords: { type: String, default: '' },
    paidAmount: { type: Number, default: 0, min: 0 },
    remainingBalance: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['unpaid', 'partial', 'paid', 'cancelled'],
      default: 'unpaid',
    },
    cancelReason: { type: String, default: '' },
    notes: { type: String, trim: true, default: '' },
    auditHistory: [invoiceAuditSchema],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// Prevent accidental duplicate tax invoices for the same active order
invoiceSchema.index({ tenantId: 1, invoiceNumber: 1 }, { unique: true });
invoiceSchema.index(
  { order: 1, documentType: 1 },
  {
    unique: true,
    partialFilterExpression: {
      order: { $type: 'objectId' },
      documentType: 'tax_invoice',
      status: { $ne: 'cancelled' },
    },
  }
);
invoiceSchema.index({ customer: 1, invoiceDate: -1 });
invoiceSchema.index({ financialYear: 1, month: 1 });
invoiceSchema.index({ status: 1 });

module.exports = mongoose.model('Invoice', invoiceSchema);
