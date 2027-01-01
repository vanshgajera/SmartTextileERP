const path = require('path');
const fs = require('fs');
const Company = require('../models/Company');
const { INDIAN_STATES } = require('../config/constants');
const { logAudit } = require('../services/auditService');

// @route   GET /api/company
exports.getCompany = async (req, res, next) => {
  try {
    const company = await Company.findOne({ tenantId: req.user.tenantId }).populate('updatedBy', 'name email');
    res.json({
      success: true,
      data: company,
      states: INDIAN_STATES,
    });
  } catch (err) {
    next(err);
  }
};

// @route   PUT /api/company
exports.upsertCompany = async (req, res, next) => {
  try {
    const allowedFields = [
      'companyName', 'ownerName', 'tagline', 'website', 'upiId', 'gstin', 'panNumber', 'address', 'state', 'stateCode',
      'city', 'pincode', 'mobile', 'email', 'bankName', 'accountNumber', 'ifscCode',
      'branchName', 'invoicePrefix', 'financialYear', 'termsAndConditions',
    ];

    const payload = { updatedBy: req.user._id };
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) payload[key] = req.body[key];
    }

    // Auto-sync state name if stateCode provided
    if (payload.stateCode && !payload.state) {
      const matched = INDIAN_STATES.find((s) => s.code === payload.stateCode);
      if (matched) payload.state = matched.name;
    }

    let company = await Company.findOne({ tenantId: req.user.tenantId });
    const isNew = !company;

    if (company) {
      Object.assign(company, payload);
      await company.save();
    } else {
      company = await Company.create({ ...payload, tenantId: req.user.tenantId });
    }

    await logAudit({
      req,
      action: isNew ? 'CREATE' : 'UPDATE',
      module: 'company',
      recordId: company._id,
      description: `${isNew ? 'Created' : 'Updated'} company profile: ${company.companyName}`,
    });

    res.json({
      success: true,
      message: 'Company profile saved successfully.',
      data: company,
    });
  } catch (err) {
    next(err);
  }
};

// @route   POST /api/company/logo
exports.uploadCompanyLogo = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please select a logo image file.' });
    }

    const company = await Company.findOne({ tenantId: req.user.tenantId });
    if (!company) {
      return res.status(404).json({
        success: false,
        message: 'Please save company profile details before uploading a logo.',
      });
    }

    // Delete old logo file if exists
    if (company.logo && company.logo.startsWith('/uploads/logos/')) {
      const oldPath = path.join(__dirname, '..', company.logo);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }

    company.logo = `/uploads/logos/${req.file.filename}`;
    company.updatedBy = req.user._id;
    await company.save();

    await logAudit({
      req,
      action: 'UPLOAD',
      module: 'company',
      recordId: company._id,
      description: 'Updated company logo',
    });

    res.json({
      success: true,
      message: 'Company logo uploaded successfully.',
      logo: company.logo,
      data: company,
    });
  } catch (err) {
    next(err);
  }
};
