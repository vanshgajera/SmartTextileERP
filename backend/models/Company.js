const mongoose = require('mongoose');
const { GSTIN_REGEX, PAN_REGEX, IFSC_REGEX, PINCODE_REGEX, EMAIL_REGEX } = require('../config/constants');

const companySchema = new mongoose.Schema(
  {
    tenantId: { type: String, required: true, unique: true, index: true, uppercase: true, trim: true },
    companyName: { type: String, required: [true, 'Company name is required'], trim: true, maxlength: 150 },
    ownerName: { type: String, required: [true, 'Owner name is required'], trim: true, maxlength: 100 },
    tagline: { type: String, trim: true, default: 'Manufacturing & Supply of Embroidery & Textile Job Work', maxlength: 180 },
    website: { type: String, trim: true, default: '' },
    upiId: { type: String, trim: true, default: '' },
    logo: { type: String, default: '' },
    gstin: {
      type: String,
      required: [true, 'GSTIN is required'],
      uppercase: true,
      trim: true,
      match: [GSTIN_REGEX, 'Invalid Indian GSTIN format (e.g., 24AABCU9603R1ZM)'],
    },
    panNumber: {
      type: String,
      uppercase: true,
      trim: true,
      validate: {
        validator: (v) => !v || PAN_REGEX.test(v),
        message: 'Invalid PAN format (e.g., AABCU9603R)',
      },
    },
    address: { type: String, required: [true, 'Address is required'], trim: true },
    state: { type: String, required: [true, 'State is required'], trim: true },
    stateCode: {
      type: String,
      required: [true, 'State code is required'],
      trim: true,
      match: [/^[0-9]{2}$/, 'State code must be 2 digits (e.g., 24)'],
    },
    city: { type: String, required: [true, 'City is required'], trim: true },
    pincode: {
      type: String,
      required: [true, 'Pincode is required'],
      trim: true,
      match: [PINCODE_REGEX, 'Invalid 6-digit Indian pincode'],
    },
    mobile: { type: String, required: [true, 'Mobile number is required'], trim: true },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
      match: [EMAIL_REGEX, 'Invalid email address'],
    },
    bankName: { type: String, trim: true, default: '' },
    accountNumber: { type: String, trim: true, default: '' },
    ifscCode: {
      type: String,
      uppercase: true,
      trim: true,
      validate: {
        validator: (v) => !v || IFSC_REGEX.test(v),
        message: 'Invalid IFSC code (e.g., HDFC0001234)',
      },
    },
    branchName: { type: String, trim: true, default: '' },
    invoicePrefix: { type: String, trim: true, uppercase: true, default: 'STE', maxlength: 10 },
    financialYear: {
      type: String,
      trim: true,
      default: '2026-27',
      match: [/^\d{4}-\d{2}$/, 'Financial year must be in YYYY-YY format (e.g., 2026-27)'],
    },
    termsAndConditions: {
      type: String,
      default: '1. Goods once sold will not be taken back.\n2. Subject to local jurisdiction.\n3. Payment due within 30 days from invoice date.',
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Company', companySchema);
