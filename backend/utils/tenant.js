// Helper to keep queries scoped to the logged-in user's factory
function withTenant(req, filter = {}) {
  return { ...filter, tenantId: req.user.tenantId };
}

function stampTenant(req, data = {}) {
  return { ...data, tenantId: req.user.tenantId };
}

module.exports = { tScope: withTenant, tStamp: stampTenant };
