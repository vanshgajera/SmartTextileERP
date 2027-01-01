import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { formatDateTime } from '../utils/format';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/system/audit-logs?limit=50')
      .then((res) => setLogs(res.data.data || []))
      .finally(() => setLoading(false));
  }, []);

  const badgeMap = {
    CREATE: 'success',
    UPDATE: 'primary',
    DELETE: 'danger',
    CANCEL: 'warning',
    LOGIN: 'info',
    LOGOUT: 'secondary',
    ROLE_CHANGE: 'warning',
    UPLOAD: 'info',
  };

  return (
    <div>
      <div className="mb-4">
        <h4 className="fw-bold mb-0">Audit Logs</h4>
        <small className="text-muted">Security &amp; compliance history of logins, role changes, and record updates.</small>
      </div>
      <div className="erp-card p-3">
        <div className="table-responsive">
          <table className="table table-hover mb-0">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>User</th>
                <th>Role</th>
                <th>Action</th>
                <th>Module</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6" className="text-center py-4"><div className="spinner-border spinner-border-sm text-primary" /></td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan="6" className="text-center text-muted py-4">No audit entries recorded yet.</td></tr>
              ) : (
                logs.map((l) => (
                  <tr key={l._id}>
                    <td className="small text-muted">{formatDateTime(l.createdAt)}</td>
                    <td className="small fw-semibold">{l.userEmail || 'System'}</td>
                    <td className="small">{l.userRole || '-'}</td>
                    <td><span className={`badge text-bg-${badgeMap[l.action] || 'secondary'}`}>{l.action}</span></td>
                    <td className="small text-uppercase">{l.module}</td>
                    <td className="small">{l.description}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
