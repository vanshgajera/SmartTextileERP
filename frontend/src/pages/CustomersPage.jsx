import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useLang } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { formatINR } from '../utils/format';

const EMPTY = { name: '', contactPerson: '', gstin: '', mobile: '', email: '', billingAddress: '', shippingAddress: '', city: '', state: 'Gujarat', stateCode: '24', pincode: '', openingBalance: 0 };

export default function CustomersPage() {
  const { t } = useLang();
  const { showToast } = useToast();
  const { confirmDelete } = useConfirm();
  const [rows, setRows] = useState([]);
  const [states, setStates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(false);
  const [viewDoc, setViewDoc] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, mRes] = await Promise.all([api.get('/customers', { params: { search } }), api.get('/system/meta')]);
      setRows(cRes.data.data || []);
      setStates(mRes.data.states || []);
    } catch (err) {
      showToast(err.response?.data?.message || 'Error loading customers', 'danger');
    } finally {
      setLoading(false);
    }
  }, [search, showToast]);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => { setEditing(null); setForm(EMPTY); setModal(true); };
  const openEdit = (r) => { setEditing(r); setForm({ ...EMPTY, ...r }); setModal(true); };
  const openView = async (id) => {
    const { data } = await api.get(`/customers/${id}`);
    setViewDoc(data.data);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) await api.put(`/customers/${editing._id}`, form);
      else await api.post('/customers', form);
      showToast(t('common.save'), 'success');
      setModal(false);
      load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Save failed', 'danger');
    }
  };

  const handleDelete = async (r) => {
    const ok = await confirmDelete({ itemName: r.name });
    if (!ok) return;
    try {
      await api.delete(`/customers/${r._id}`);
      showToast('Deleted', 'info');
      load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Delete failed', 'danger');
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <h4 className="fw-bold mb-0">{t('menu.customers')}</h4>
        <button className="btn btn-sm btn-erp-primary" onClick={openAdd}>
          <i className="bi bi-plus-lg me-1" /> {t('modules.addCustomer')}
        </button>
      </div>

      <div className="erp-card p-3 mb-3">
        <input className="form-control form-control-sm" style={{ maxWidth: 340 }} placeholder={t('common.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <div className="erp-card p-3">
        <div className="table-responsive">
          <table className="table table-hover mb-0">
            <thead>
              <tr>
                <th>{t('common.name')}</th>
                <th>{t('common.gstin')}</th>
                <th>{t('common.mobile')}</th>
                <th>{t('common.state')}</th>
                <th className="text-end">{t('modules.totalPurchase')}</th>
                <th className="text-end">{t('modules.pendingPayment')}</th>
                <th className="text-end">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan="7" className="text-center py-4">{t('common.loading')}</td></tr>
                : rows.length === 0 ? <tr><td colSpan="7" className="text-center text-muted py-4">{t('common.noData')}</td></tr>
                : rows.map((r) => (
                  <tr key={r._id}>
                    <td className="fw-semibold">{r.name}<div className="small text-muted fw-normal">{r.city}</div></td>
                    <td className="small">{r.gstin || '-'}</td>
                    <td>{r.mobile}</td>
                    <td>{r.state} ({r.stateCode})</td>
                    <td className="text-end">{formatINR(r.totalPurchase)}</td>
                    <td className="text-end fw-semibold text-danger">{formatINR(r.pendingPayment)}</td>
                    <td className="text-end text-nowrap">
                      <button className="btn btn-sm btn-outline-info me-1" onClick={() => openView(r._id)} title={t('common.view')}><i className="bi bi-eye" /></button>
                      <button className="btn btn-sm btn-outline-primary me-1" onClick={() => openEdit(r)} title={t('common.edit')}><i className="bi bi-pencil" /></button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(r)} title={t('common.delete')}><i className="bi bi-trash" /></button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content">
              <form onSubmit={handleSave}>
                <div className="modal-header">
                  <h5 className="modal-title fs-6 fw-bold">{editing ? t('common.edit') : t('modules.addCustomer')}</h5>
                  <button type="button" className="btn-close" onClick={() => setModal(false)} />
                </div>
                <div className="modal-body">
                  <div className="row g-3">
                    <div className="col-md-6"><label className="form-label small fw-semibold">{t('common.name')} *</label><input className="form-control" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                    <div className="col-md-6"><label className="form-label small fw-semibold">{t('common.gstin')}</label><input className="form-control text-uppercase" maxLength={15} placeholder="24AAACL1234A1Z5" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} /></div>
                    <div className="col-md-6"><label className="form-label small fw-semibold">{t('common.mobile')} *</label><input className="form-control" required value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} /></div>
                    <div className="col-md-6"><label className="form-label small fw-semibold">{t('common.email')}</label><input type="email" className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                    <div className="col-md-6"><label className="form-label small fw-semibold">{t('modules.billingAddress')} *</label><textarea className="form-control" rows={2} required value={form.billingAddress} onChange={(e) => setForm({ ...form, billingAddress: e.target.value })} /></div>
                    <div className="col-md-6"><label className="form-label small fw-semibold">{t('modules.shippingAddress')}</label><textarea className="form-control" rows={2} value={form.shippingAddress} onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })} /></div>
                    <div className="col-md-4"><label className="form-label small fw-semibold">{t('common.state')} *</label>
                      <select className="form-select" value={form.stateCode} onChange={(e) => { const s = states.find((x) => x.code === e.target.value); setForm({ ...form, stateCode: e.target.value, state: s?.name || '' }); }}>
                        {states.map((s) => <option key={s.code} value={s.code}>{s.code} - {s.name}</option>)}
                      </select>
                    </div>
                    <div className="col-md-4"><label className="form-label small fw-semibold">{t('common.city')}</label><input className="form-control" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
                    <div className="col-md-4"><label className="form-label small fw-semibold">{t('modules.openingBalance')}</label><input type="number" className="form-control" value={form.openingBalance} onChange={(e) => setForm({ ...form, openingBalance: Number(e.target.value) })} /></div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setModal(false)}>{t('common.cancel')}</button>
                  <button type="submit" className="btn btn-sm btn-erp-primary">{t('common.save')}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {viewDoc && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fs-6 fw-bold">{viewDoc.name}</h5>
                <button type="button" className="btn-close" onClick={() => setViewDoc(null)} />
              </div>
              <div className="modal-body">
                <div className="row g-2 mb-3 small">
                  <div className="col-6"><strong>{t('common.gstin')}:</strong> {viewDoc.gstin || '-'}</div>
                  <div className="col-6"><strong>{t('common.mobile')}:</strong> {viewDoc.mobile}</div>
                  <div className="col-6"><strong>{t('modules.totalPurchase')}:</strong> {formatINR(viewDoc.totalPurchase)}</div>
                  <div className="col-6 text-danger"><strong>{t('modules.pendingPayment')}:</strong> {formatINR(viewDoc.pendingPayment)}</div>
                </div>
                <h6 className="small fw-bold text-uppercase text-muted">{t('menu.orders')} ({viewDoc.orders?.length || 0})</h6>
                <div className="table-responsive">
                  <table className="table table-sm">
                    <thead><tr><th>{t('modules.orderNumber')}</th><th>{t('modules.design')}</th><th>{t('modules.pieces')}</th><th>{t('common.amount')}</th><th>{t('common.status')}</th></tr></thead>
                    <tbody>{(viewDoc.orders || []).map((o) => <tr key={o._id}><td>{o.orderNumber}</td><td>{o.design?.designName}</td><td>{o.totalPieces}</td><td>{formatINR(o.totalAmount)}</td><td>{o.status}</td></tr>)}</tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
