const AuditLog = require('../models/AuditLog');

const logAudit = async ({ req, user = null, action, module: moduleName, recordId = '', description = '', changes = null }) => {
  try {
    const actor = user || (req && req.user) || null;
    await AuditLog.create({
      tenantId: actor?.tenantId || '',
      user: actor ? actor._id : null,
      userEmail: actor ? actor.email : '',
      userRole: actor ? actor.role : '',
      action,
      module: moduleName,
      recordId: recordId ? String(recordId) : '',
      description,
      changes,
      ipAddress: req ? req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '' : '',
    });
  } catch (err) {
    console.warn('[AuditLog] Failed to record log:', err.message);
  }
};

module.exports = { logAudit };
