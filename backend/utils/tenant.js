// Tenant isolation query helpers
const tScope = (req, filter = {}) => ({
  ...filter,
  tenantId: req.user.tenantId,
});

const tStamp = (req, data = {}) => ({
  ...data,
  tenantId: req.user.tenantId,
});

module.exports = { tScope, tStamp };
