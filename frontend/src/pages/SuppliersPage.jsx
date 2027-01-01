import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useLang } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { formatINR } from '../utils/format';

const EMPTY = { name: '', gstin: '', mobile: '', email: '', address: '', city: '', state: 'Gujarat', stateCode: '24', openingBalance: 0 };

export default function SuppliersPage() {
  const { t } = useLang();
  const { showToast } = useToast();
  const { confirmDelete } = useConfirm();
  const [rows, setRows] = useState([]);
  const [states, setStates] = useState([]);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    const [sRes, mRes] = await Promise.all([api.get('/suppliers', { params: { search } }), api.get('/system/meta')]);
    setRows(sRes.data.data || []);
    setStates(mRes.data.states || []);
  }, [search]);

  useEffect(() => { load(); }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) await api.put(`/suppliers/${editing._id}`, form);
      else await api.post('/suppliers', form);
      showToast(t('common.save'), 'success');
      setModal(false);
      load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Error', 'danger');
    }
  };

  const handleDelete = async (r) => {
    const ok = await confirmDelete({ itemName: r.name });
    if (!ok) return;
    try {
      await api.delete(`/suppliers/${r._id}`);
      load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Error', 'danger');
    }
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="fw-bold mb-0">{t('menu.suppliers')}</h4>
        <button className="btn btn-sm btn-erp-primary" onClick={() => { setEditing(null); setForm(EMPTY); setModal(true); }}>
          <i className="bi bi-plus-lg me-1" /> {t('modules.addSupplier')}
        </button>
      </div>
      <div className="erp-card p-3 mb-3">
        <input className="form-control form-control-sm" style={{ maxWidth: 340 }} placeholder={t('common.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <div className="erp-card p-3">
        <div className="table-responsive">
          <table className="table table-hover mb-0">
            <thead>
              <tr><th>{t('common.name')}</th><th>{t('common.gstin')}</th><th>{t('common.mobile')}</th><th>{t('common.state')}</th><th className="text-end">{t('modules.totalPurchase')}</th><th className="text-end">{t('modules.pendingPayment')}</th><th className="text-end">{t('common.actions')}</th></tr>
            </thead>
            <tbody>
              {rows.length === 0 ? <tr><td colSpan="7" className="text-center text-muted py-4">{t('common.noData')}</td></tr>
                : rows.map((r) => (
                  <tr key={r._id}>
                    <td className="fw-semibold">{r.name}<div className="small text-muted fw-normal">{r.city}</div></td>
                    <td className="small">{r.gstin || '-'}</td>
                    <td>{r.mobile}</td>
                    <td>{r.state} ({r.stateCode})</td>
                    <td className="text-end">{formatINR(r.totalPurchase)}</td>
                    <td className="text-end text-danger fw-semibold">{formatINR(r.pendingPayment)}</td>
                    <td className="text-end text-nowrap">
                      <button className="btn btn-sm btn-outline-primary me-1" onClick={() => { setEditing(r); setForm({ ...EMPTY, ...r }); setModal(true); }}><i className="bi bi-pencil" /></button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(r)}><i className="bi bi-trash" /></button>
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
                <div className="modal-header"><h5 className="modal-title fs-6 fw-bold">{editing ? t('common.edit') : t('modules.addSupplier')}</h5><button type="button" className="btn-close" onClick={() => setModal(false)} /></div>
                <div className="modal-body row g-3">
                  <div className="col-md-6"><label className="form-label small fw-semibold">{t('common.name')} *</label><input className="form-control" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                  <div className="col-md-6"><label className="form-label small fw-semibold">{t('common.gstin')}</label><input className="form-control text-uppercase" maxLength={15} value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} /></div>
                  <div className="col-md-6"><label className="form-label small fw-semibold">{t('common.mobile')} *</label><input className="form-control" required value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} /></div>
                  <div className="col-md-6"><label className="form-label small fw-semibold">{t('common.email')}</label><input type="email" className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                  <div className="col-12"><label className="form-label small fw-semibold">{t('common.address')} *</label><input className="form-control" required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
                  <div className="col-md-4"><label className="form-label small fw-semibold">{t('common.state')}</label>
                    <select className="form-select" value={form.stateCode} onChange={(e) => { const s = states.find((x) => x.code === e.target.value); setForm({ ...form, stateCode: e.target.value, state: s?.name || '' }); }}>
                      {states.map((s) => <option key={s.code} value={s.code}>{s.code} - {s.name}</option>)}
                    </select>
                  </div>
                  <div className="col-md-4"><label className="form-label small fw-semibold">{t('common.city')}</label><input className="form-control" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
                  <div className="col-md-4"><label className="form-label small fw-semibold">{t('modules.openingBalance')}</label><input type="number" className="form-control" value={form.openingBalance} onChange={(e) => setForm({ ...form, openingBalance: Number(e.target.value) })} /></div>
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
    </div>
  );
}
