import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { formatDateTime } from '../utils/format';

const ROLE_OPTIONS = [
  { value: 'admin', label: 'Admin / Owner', badge: 'danger' },
  { value: 'manager', label: 'Manager', badge: 'primary' },
  { value: 'accountant', label: 'Accountant', badge: 'success' },
  { value: 'production_manager', label: 'Production Manager', badge: 'warning' },
  { value: 'worker', label: 'Worker', badge: 'secondary' },
];

const EMPTY_USER = { name: '', email: '', mobile: '', password: '', role: 'worker', isActive: true };

export default function UsersManagement() {
  const { showToast } = useToast();
  const { confirmDelete } = useConfirm();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_USER);
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/users', {
        params: { search, role: roleFilter, status: statusFilter, limit: 50 },
      });
      setUsers(data.data || []);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load users.', 'danger');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, statusFilter, showToast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_USER);
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setForm({ name: u.name, email: u.email, mobile: u.mobile || '', password: '', role: u.role, isActive: u.isActive });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const payload = { ...form };
        if (!payload.password) delete payload.password;
        await api.put(`/users/${editing._id}`, payload);
        showToast('User updated successfully.', 'success');
      } else {
        await api.post('/users', form);
        showToast('User created successfully.', 'success');
      }
      setModalOpen(false);
      loadUsers();
    } catch (err) {
      showToast(err.response?.data?.message || 'Operation failed.', 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (u) => {
    const ok = await confirmDelete({ itemName: `${u.name} (${u.email})` });
    if (!ok) return;
    try {
      await api.delete(`/users/${u._id}`);
      showToast('User deleted.', 'info');
      loadUsers();
    } catch (err) {
      showToast(err.response?.data?.message || 'Delete failed.', 'danger');
    }
  };

  const getBadge = (role) => ROLE_OPTIONS.find((r) => r.value === role)?.badge || 'secondary';

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h4 className="fw-bold mb-0">Users &amp; Roles Management</h4>
          <small className="text-muted">Manage role-based access for Admin, Manager, Accountant, Production Manager &amp; Worker.</small>
        </div>
        <button className="btn btn-sm btn-erp-primary" onClick={openAdd}>
          <i className="bi bi-person-plus-fill me-1" /> Add User
        </button>
      </div>

      {/* Filters */}
      <div className="erp-card p-3 mb-3">
        <div className="row g-2">
          <div className="col-md-5">
            <input
              className="form-control form-control-sm"
              placeholder="Search by name, email, or mobile..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="col-md-3">
            <select className="form-select form-select-sm" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="">All Roles</option>
              {ROLE_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>
          <div className="col-md-2">
            <select className="form-select form-select-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="col-md-2">
            <button
              className="btn btn-sm btn-outline-secondary w-100"
              onClick={() => { setSearch(''); setRoleFilter(''); setStatusFilter(''); }}
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="erp-card p-3">
        <div className="table-responsive">
          <table className="table table-hover mb-0">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Mobile</th>
                <th>Role</th>
                <th>Status</th>
                <th>Last Login</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" className="text-center py-4"><div className="spinner-border spinner-border-sm text-primary" /></td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan="7" className="text-center text-muted py-4">No users found.</td></tr>
              ) : (
                users.map((u) => (
                  <tr key={u._id}>
                    <td className="fw-semibold">{u.name}</td>
                    <td>{u.email}</td>
                    <td>{u.mobile || '-'}</td>
                    <td><span className={`badge text-bg-${getBadge(u.role)}`}>{u.roleLabel || u.role}</span></td>
                    <td>
                      <span className={`badge ${u.isActive ? 'text-bg-success' : 'text-bg-secondary'}`}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="small text-muted">{u.lastLogin ? formatDateTime(u.lastLogin) : 'Never'}</td>
                    <td className="text-end">
                      <button className="btn btn-sm btn-outline-primary me-1" onClick={() => openEdit(u)} title="Edit">
                        <i className="bi bi-pencil" />
                      </button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(u)} title="Delete">
                        <i className="bi bi-trash" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }} tabIndex="-1">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <form onSubmit={handleSubmit}>
                <div className="modal-header">
                  <h5 className="modal-title fs-6 fw-bold">{editing ? 'Edit User' : 'Add New User'}</h5>
                  <button type="button" className="btn-close" onClick={() => setModalOpen(false)} />
                </div>
                <div className="modal-body">
                  <div className="row g-3">
                    <div className="col-12">
                      <label className="form-label small fw-semibold">Full Name *</label>
                      <input className="form-control" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                    </div>
                    <div className="col-md-7">
                      <label className="form-label small fw-semibold">Email *</label>
                      <input type="email" className="form-control" required disabled={Boolean(editing)} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                    </div>
                    <div className="col-md-5">
                      <label className="form-label small fw-semibold">Mobile</label>
                      <input className="form-control" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small fw-semibold">Role *</label>
                      <select className="form-select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                        {ROLE_OPTIONS.map((r) => (
                          <option key={r.value} value={r.value}>{r.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small fw-semibold">{editing ? 'New Password (optional)' : 'Password *'}</label>
                      <input
                        type="password"
                        className="form-control"
                        required={!editing}
                        minLength={6}
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                      />
                    </div>
                    <div className="col-12">
                      <div className="form-check form-switch">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          id="userActive"
                          checked={form.isActive}
                          onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                        />
                        <label className="form-check-label small" htmlFor="userActive">Account Active</label>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
                  <button type="submit" className="btn btn-sm btn-erp-primary" disabled={saving}>
                    {saving ? 'Saving...' : editing ? 'Update User' : 'Create User'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
