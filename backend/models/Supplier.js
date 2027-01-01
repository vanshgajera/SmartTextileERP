const mongoose = require('mongoose');
const { GSTIN_REGEX, EMAIL_REGEX } = require('../config/constants');

const supplierSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true, uppercase: true, trim: true },
    name: { type: String, required: [true, 'Supplier name is required'], trim: true, maxlength: 150 },
    contactPerson: { type: String, trim: true, default: '' },
    gstin: {
      type: String,
      uppercase: true,
      trim: true,
      default: '',
      validate: {
        validator: (v) => !v || GSTIN_REGEX.test(v),
        message: 'Invalid Indian GSTIN format',
      },
    },
    mobile: { type: String, required: [true, 'Mobile number is required'], trim: true },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: '',
      validate: {
        validator: (v) => !v || EMAIL_REGEX.test(v),
        message: 'Invalid email address',
      },
    },
    address: { type: String, required: [true, 'Address is required'], trim: true },
    city: { type: String, trim: true, default: '' },
    state: { type: String, required: [true, 'State is required'], trim: true },
    stateCode: { type: String, required: [true, 'State code is required'], trim: true, match: /^[0-9]{2}$/ },
    pincode: { type: String, trim: true, default: '' },
    materialCategories: [{ type: String, enum: ['fabric', 'thread', 'zari', 'needle', 'other'] }],
    openingBalance: { type: Number, default: 0 },
    notes: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

supplierSchema.index({ name: 'text', mobile: 'text', gstin: 'text' });
supplierSchema.index({ isActive: 1 });

module.exports = mongoose.model('Supplier', supplierSchema);
