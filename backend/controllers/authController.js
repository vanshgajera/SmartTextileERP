const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Company = require('../models/Company');
const Counter = require('../models/Counter');
const { MODULE_PERMISSIONS, ROLE_LABELS } = require('../config/constants');
const { logAudit } = require('../services/auditService');
const { getFinancialYear } = require('../services/calculationService');

const signTokens = (user) => {
  const accessToken = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });
  const refreshToken = jwt.sign({ id: user._id }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  });
  return { accessToken, refreshToken };
};

const getAllowedModules = (role) =>
  Object.entries(MODULE_PERMISSIONS)
    .filter(([, roles]) => roles.includes(role))
    .map(([mod]) => mod);

// @route   POST /api/auth/login
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Account is disabled. Please contact Admin.' });
    }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const { accessToken, refreshToken } = signTokens(user);
    await logAudit({
      req,
      user,
      action: 'LOGIN',
      module: 'auth',
      recordId: user._id,
      description: `User logged in (${ROLE_LABELS[user.role] || user.role})`,
    });

    res.json({
      success: true,
      message: 'Login successful.',
      token: accessToken,
      refreshToken,
      user: {
        ...user.toSafeJSON(),
        roleLabel: ROLE_LABELS[user.role] || user.role,
        allowedModules: getAllowedModules(user.role),
      },
    });
  } catch (err) {
    next(err);
  }
};

// @route   POST /api/auth/register
// Public self-registration creates a BRAND-NEW isolated factory/tenant with a Unique Factory ID (e.g. FCT-1002)!
exports.register = async (req, res, next) => {
  try {
    const { name, companyName, email, mobile, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const exists = await User.findOne({ email: email.toLowerCase().trim() });
    if (exists) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    // Generate guaranteed unique Factory / Tenant ID (FCT-1002, FCT-1003, ...)
    const seq = await Counter.getNextSequence('tenant_id');
    const tenantId = `FCT-${1000 + seq}`;

    const user = await User.create({
      tenantId,
      name: name.trim(),
      email: email.toLowerCase().trim(),
      mobile: mobile || '',
      password,
      role: 'admin', // Every newly registered owner is Admin of their OWN isolated factory!
      createdBy: null,
    });

    // Auto-create their isolated Company Profile shell (valid placeholder GSTIN optional later on update)
    const bizName = (companyName || `${name}'s Embroidery Works`).trim();
    await Company.create({
      tenantId,
      companyName: bizName,
      ownerName: name.trim(),
      tagline: 'Manufacturing & Supply of Embroidery & Textile Job Work',
      gstin: '24AAAAA0000A1Z5',
      address: 'Update your factory address in Company Profile',
      state: 'Gujarat',
      stateCode: '24',
      city: 'Surat',
      pincode: '395002',
      mobile: mobile || '9000000000',
      email: email.toLowerCase().trim(),
      invoicePrefix: bizName.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'INV',
      financialYear: getFinancialYear(new Date()),
      updatedBy: user._id,
    });

    const { accessToken, refreshToken } = signTokens(user);

    await logAudit({
      req,
      user,
      action: 'CREATE',
      module: 'auth',
      recordId: user._id,
      description: `Registered new isolated factory account (${tenantId})`,
    });

    res.status(201).json({
      success: true,
      message: `Account registered! Your unique Factory ID is ${tenantId}.`,
      token: accessToken,
      refreshToken,
      user: {
        ...user.toSafeJSON(),
        roleLabel: ROLE_LABELS[user.role] || user.role,
        allowedModules: getAllowedModules(user.role),
      },
    });
  } catch (err) {
    next(err);
  }
};

// @route   POST /api/auth/refresh
exports.refreshToken = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ success: false, message: 'Refresh token is required.' });
    }

    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const user = await User.findById(decoded.id);
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Invalid refresh token.' });
    }

    const tokens = signTokens(user);
    res.json({ success: true, token: tokens.accessToken, refreshToken: tokens.refreshToken });
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Refresh token expired or invalid.' });
  }
};

// @route   GET /api/auth/me
exports.getMe = async (req, res, next) => {
  try {
    res.json({
      success: true,
      user: {
        ...req.user.toObject(),
        roleLabel: ROLE_LABELS[req.user.role] || req.user.role,
        allowedModules: getAllowedModules(req.user.role),
      },
    });
  } catch (err) {
    next(err);
  }
};

// @route   PUT /api/auth/change-password
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password (min 6 characters) are required.',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!(await user.comparePassword(currentPassword))) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }

    user.password = newPassword;
    await user.save();

    await logAudit({
      req,
      action: 'UPDATE',
      module: 'auth',
      recordId: user._id,
      description: 'User changed own password',
    });

    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
};

// @route   POST /api/auth/logout
exports.logout = async (req, res) => {
  await logAudit({
    req,
    action: 'LOGOUT',
    module: 'auth',
    recordId: req.user?._id,
    description: 'User logged out',
  });
  res.json({ success: true, message: 'Logged out successfully.' });
};
