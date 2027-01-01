import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { formatINR, formatDate, formatNumber, ORDER_STATUS_BADGE } from '../utils/format';

export default function OrdersPage() {
  const { user } = useAuth();
  const { t } = useLang();
  const isWorker = user?.role === 'worker';
  const canDelete = ['admin', 'manager'].includes(user?.role);
  const { showToast } = useToast();
  const { confirmDelete } = useConfirm();
  const [rows, setRows] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [designs, setDesigns] = useState([]);
  const [searchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') || '');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ customer: '', design: '', deliveryDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10), totalPieces: 100, ratePerPiece: 200, advancePayment: 0, status: 'Pending' });

  const load = useCallback(async () => {
    const [o, c, d] = await Promise.all([
      api.get('/orders', { params: { status: statusFilter } }),
      isWorker ? Promise.resolve({ data: { data: [] } }) : api.get('/customers').catch(() => ({ data: { data: [] } })),
      api.get('/designs').catch(() => ({ data: { data: [] } })),
    ]);
    setRows(o.data.data || []);
    setCustomers(c.data.data || []);
    setDesigns(d.data.data || []);
  }, [statusFilter, isWorker]);

  useEffect(() => {
    const s = searchParams.get('status');
    if (s !== null && s !== statusFilter) setStatusFilter(s);
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await api.post('/orders', form);
      showToast('Order created!', 'success');
      setModal(false);
      load();
    } catch (err) { showToast(err.response?.data?.message || 'Error', 'danger'); }
  };

  const changeStatus = async (id, status) => {
    await api.put(`/orders/${id}`, { status });
    showToast(`Status updated to ${status}`, 'success');
    load();
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="fw-bold mb-0">{t('menu.orders')}</h4>
        {!isWorker && (
          <button className="btn btn-sm btn-erp-primary" onClick={() => setModal(true)}>
            <i className="bi bi-plus-lg me-1" /> {t('modules.newOrder')}
          </button>
        )}
      </div>
      <div className="erp-card p-3 mb-3">
        <select className="form-select form-select-sm" style={{ maxWidth: 200 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">{t('common.all')}</option>
          {['Pending', 'Processing', 'Completed', 'Delivered', 'Cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <div className="erp-card p-3">
        <div className="table-responsive">
          <table className="table table-hover mb-0">
            <thead>
              <tr><th>{t('modules.orderNumber')}</th><th>{t('modules.customer')}</th><th>{t('modules.design')}</th><th>{t('modules.deliveryDate')}</th><th className="text-end">{t('modules.pieces')}</th><th className="text-end">{t('common.total')}</th><th className="text-end">{t('modules.remaining')}</th><th>{t('common.status')}</th><th className="text-end">{t('common.actions')}</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id}>
                  <td className="fw-bold">{r.orderNumber}</td>
                  <td>{r.customer?.name}</td>
                  <td>{r.design?.designName}<div className="small text-muted">{formatNumber(r.totalStitchCount)} stitches</div></td>
                  <td>{formatDate(r.deliveryDate)}</td>
                  <td className="text-end">{r.completedPieces}/{r.totalPieces}</td>
                  <td className="text-end fw-semibold">{formatINR(r.totalAmount)}</td>
                  <td className="text-end text-danger">{formatINR(r.remainingPayment)}</td>
                  <td>
                    <select className={`form-select form-select-sm border-0 badge text-bg-${ORDER_STATUS_BADGE[r.status] || 'secondary'}`} style={{ width: 'auto' }} value={r.status} onChange={(e) => changeStatus(r._id, e.target.value)}>
                      {['Pending', 'Processing', 'Completed', 'Delivered', 'Cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="text-end">{canDelete && <button className="btn btn-sm btn-outline-danger" onClick={async () => { if (await confirmDelete({ itemName: r.orderNumber })) { await api.delete(`/orders/${r._id}`); load(); } }}><i className="bi bi-trash" /></button>}</td>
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
                <div className="modal-header"><h5 className="modal-title fs-6 fw-bold">{t('modules.newOrder')}</h5><button type="button" className="btn-close" onClick={() => setModal(false)} /></div>
                <div className="modal-body row g-3">
                  <div className="col-md-6"><label className="form-label small fw-semibold">{t('modules.customer')} *</label><select className="form-select" required value={form.customer} onChange={(e) => setForm({ ...form, customer: e.target.value })}><option value="">Select...</option>{customers.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></div>
                  <div className="col-md-6"><label className="form-label small fw-semibold">{t('modules.design')} *</label><select className="form-select" required value={form.design} onChange={(e) => { const d = designs.find((x) => x._id === e.target.value); setForm({ ...form, design: e.target.value, ratePerPiece: d?.designRate || 0 }); }}><option value="">Select...</option>{designs.map((d) => <option key={d._id} value={d._id}>{d.designName} ({d.designCode})</option>)}</select></div>
                  <div className="col-md-4"><label className="form-label small fw-semibold">{t('modules.deliveryDate')} *</label><input type="date" className="form-control" required value={form.deliveryDate} onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })} /></div>
                  <div className="col-md-4"><label className="form-label small fw-semibold">{t('modules.pieces')} *</label><input type="number" className="form-control" required min="1" value={form.totalPieces} onChange={(e) => setForm({ ...form, totalPieces: Number(e.target.value) })} /></div>
                  <div className="col-md-4"><label className="form-label small fw-semibold">{t('common.rate')} / Pc (₹)</label><input type="number" className="form-control" required value={form.ratePerPiece} onChange={(e) => setForm({ ...form, ratePerPiece: Number(e.target.value) })} /></div>
                  <div className="col-md-4"><label className="form-label small fw-semibold">{t('modules.advance')} (₹)</label><input type="number" className="form-control" value={form.advancePayment} onChange={(e) => setForm({ ...form, advancePayment: Number(e.target.value) })} /></div>
                  <div className="col-md-8 d-flex align-items-end"><div className="alert alert-info py-2 px-3 mb-0 w-100 small"><strong>{t('common.total')}:</strong> {formatINR(form.totalPieces * form.ratePerPiece)}</div></div>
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
