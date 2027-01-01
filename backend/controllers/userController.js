const User = require('../models/User');
const { ROLE_LABELS, ALL_ROLES } = require('../config/constants');
const { logAudit } = require('../services/auditService');

// @route   GET /api/users
exports.listUsers = async (req, res, next) => {
  try {
    const { search = '', role = '', status = '', page = 1, limit = 20 } = req.query;
    const query = { tenantId: req.user.tenantId };

    if (search.trim()) {
      query.$or = [
        { name: { $regex: search.trim(), $options: 'i' } },
        { email: { $regex: search.trim(), $options: 'i' } },
        { mobile: { $regex: search.trim(), $options: 'i' } },
      ];
    }
    if (role && ALL_ROLES.includes(role)) query.role = role;
    if (status === 'active') query.isActive = true;
    if (status === 'inactive') query.isActive = false;

    const skip = (Math.max(1, Number(page)) - 1) * Number(limit);
    const [users, total] = await Promise.all([
      User.find(query).select('-password').sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).lean(),
      User.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: users.map((u) => ({ ...u, roleLabel: ROLE_LABELS[u.role] || u.role })),
      pagination: { total, page: Number(page), limit: Number(limit), pages: Math.ceil(total / Number(limit)) },
    });
  } catch (err) {
    next(err);
  }
};

// @route   POST /api/users
exports.createUser = async (req, res, next) => {
  try {
    const { name, email, mobile, password, role, isActive } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
    }
    const user = await User.create({
      tenantId: req.user.tenantId,
      name,
      email,
      mobile: mobile || '',
      password,
      role: role || 'worker',
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      createdBy: req.user._id,
    });

    await logAudit({
      req,
      action: 'CREATE',
      module: 'users',
      recordId: user._id,
      description: `Created user ${user.email} with role ${user.role}`,
    });

    res.status(201).json({
      success: true,
      message: 'User created successfully.',
      data: { ...user.toSafeJSON(), roleLabel: ROLE_LABELS[user.role] || user.role },
    });
  } catch (err) {
    next(err);
  }
};

// @route   PUT /api/users/:id
exports.updateUser = async (req, res, next) => {
  try {
    const user = await User.findOne({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    const prevRole = user.role;
    const { name, mobile, role, isActive, password } = req.body;

    // Prevent self-lockout of admin role
    if (String(user._id) === String(req.user._id) && isActive === false) {
      return res.status(400).json({ success: false, message: 'You cannot deactivate your own account.' });
    }
    if (String(user._id) === String(req.user._id) && role && role !== 'admin') {
      return res.status(400).json({ success: false, message: 'You cannot remove your own Admin role.' });
    }

    if (name !== undefined) user.name = name;
    if (mobile !== undefined) user.mobile = mobile;
    if (role !== undefined) user.role = role;
    if (isActive !== undefined) user.isActive = Boolean(isActive);
    if (password && password.length >= 6) user.password = password;

    await user.save();

    await logAudit({
      req,
      action: prevRole !== user.role ? 'ROLE_CHANGE' : 'UPDATE',
      module: 'users',
      recordId: user._id,
      description: `Updated user ${user.email}${prevRole !== user.role ? ` (role: ${prevRole} -> ${user.role})` : ''}`,
    });

    res.json({
      success: true,
      message: 'User updated successfully.',
      data: { ...user.toSafeJSON(), roleLabel: ROLE_LABELS[user.role] || user.role },
    });
  } catch (err) {
    next(err);
  }
};

// @route   DELETE /api/users/:id
exports.deleteUser = async (req, res, next) => {
  try {
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({ success: false, message: 'You cannot delete your own account.' });
    }

    const user = await User.findOneAndDelete({ _id: req.params.id, tenantId: req.user.tenantId });
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    await logAudit({
      req,
      action: 'DELETE',
      module: 'users',
      recordId: user._id,
      description: `Deleted user ${user.email}`,
    });

    res.json({ success: true, message: 'User deleted successfully.' });
  } catch (err) {
    next(err);
  }
};
