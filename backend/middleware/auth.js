const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { MODULE_PERMISSIONS } = require('../config/constants');

async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.split(' ')[1] : '';

    if (!token) {
      return res.status(401).json({ success: false, message: 'Please log in first.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({ success: false, message: 'User not found.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Account is disabled. Contact Admin.' });
    }

    req.user = user;
    next();
  } catch (err) {
    const msg = err.name === 'TokenExpiredError' ? 'Session expired. Please log in again.' : 'Invalid token.';
    return res.status(401).json({ success: false, message: msg });
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not logged in.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission for this action.',
      });
    }
    next();
  };
}

function authorizeModule(moduleKey) {
  const allowed = MODULE_PERMISSIONS[moduleKey] || ['admin'];
  return authorize(...allowed);
}

const authorizeDelete = authorize('admin', 'manager');

module.exports = { protect, authorize, authorizeModule, authorizeDelete };
