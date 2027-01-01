const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { MODULE_PERMISSIONS } = require('../config/constants');

const protect = async (req, res, next) => {
  try {
    let token = '';
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication required. Please log in.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({ success: false, message: 'User associated with this token no longer exists.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Your account has been deactivated. Contact Admin.' });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Session expired. Please log in again.' });
    }
    return res.status(401).json({ success: false, message: 'Invalid authentication token.' });
  }
};

const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Not authenticated.' });
  }
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: `Access denied. Role '${req.user.role}' does not have permission for this action.`,
    });
  }
  next();
};

const authorizeModule = (moduleKey) => (req, res, next) => {
  const allowed = MODULE_PERMISSIONS[moduleKey] || ['admin'];
  return authorize(...allowed)(req, res, next);
};

// Restrict destructive DELETE operations strictly to Admin & Manager roles
const authorizeDelete = authorize('admin', 'manager');

module.exports = { protect, authorize, authorizeModule, authorizeDelete };
