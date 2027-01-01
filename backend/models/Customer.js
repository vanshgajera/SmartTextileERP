const mongoose = require('mongoose');
const { GSTIN_REGEX, EMAIL_REGEX } = require('../config/constants');

const customerSchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, index: true, uppercase: true, trim: true },
    name: { type: String, required: [true, 'Customer name is required'], trim: true, maxlength: 150 },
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
    billingAddress: { type: String, required: [true, 'Billing address is required'], trim: true },
    shippingAddress: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    state: { type: String, required: [true, 'State is required'], trim: true },
    stateCode: { type: String, required: [true, 'State code is required'], trim: true, match: /^[0-9]{2}$/ },
    pincode: { type: String, trim: true, default: '' },
    openingBalance: { type: Number, default: 0 },
    creditLimit: { type: Number, default: 0, min: 0 },
    notes: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

customerSchema.index({ name: 'text', mobile: 'text', gstin: 'text' });
customerSchema.index({ stateCode: 1, isActive: 1 });

module.exports = mongoose.model('Customer', customerSchema);
