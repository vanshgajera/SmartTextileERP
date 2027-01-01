const mongoose = require('mongoose');
const AuditLog = require('../models/AuditLog');
const { INDIAN_STATES, ROLE_LABELS, MODULE_PERMISSIONS } = require('../config/constants');
const { checkAIHealth } = require('../services/aiService');
const { getRedisStatus } = require('../config/redis');

// @route   GET /api/system/health
exports.healthCheck = async (req, res) => {
  const mongoState = mongoose.connection.readyState; // 1 = connected
  const aiStatus = await checkAIHealth();
  res.json({
    success: true,
    service: 'Smart Textile ERP Backend',
    timestamp: new Date().toISOString(),
    database: {
      connected: mongoState === 1,
      name: mongoose.connection.name,
      host: mongoose.connection.host,
    },
    redis: getRedisStatus(),
    pythonAI: aiStatus,
  });
};

// @route   GET /api/system/meta
exports.getMeta = (req, res) => {
  res.json({
    success: true,
    states: INDIAN_STATES,
    roles: Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label })),
    permissions: MODULE_PERMISSIONS,
  });
};

// @route   GET /api/system/audit-logs
exports.getAuditLogs = async (req, res, next) => {
  try {
    const { module: mod, action, page = 1, limit = 25 } = req.query;
    const query = { tenantId: req.user.tenantId };
    if (mod) query.module = mod;
    if (action) query.action = action;

    const skip = (Math.max(1, Number(page)) - 1) * Number(limit);
    const [logs, total] = await Promise.all([
      AuditLog.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).lean(),
      AuditLog.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: logs,
      pagination: { total, page: Number(page), limit: Number(limit), pages: Math.ceil(total / Number(limit)) },
    });
  } catch (err) {
    next(err);
  }
};
