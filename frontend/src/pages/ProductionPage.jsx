import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { formatDate, formatNumber } from '../utils/format';

export default function ProductionPage() {
  const { user } = useAuth();
  const { t } = useLang();
  const isWorker = user?.role === 'worker';
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({});
  const [orders, setOrders] = useState([]);
  const [machines, setMachines] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ order: '', design: '', machine: '', worker: '', productionDate: new Date().toISOString().slice(0, 10), piecesProduced: 50, rejectedPieces: 0, fabricUsed: 0, threadUsed: 0, wastageQty: 0, status: 'completed' });

  const load = useCallback(async () => {
    const [p, o, m, w] = await Promise.all([
      api.get('/production'),
      api.get('/orders').catch(() => ({ data: { data: [] } })),
      isWorker ? Promise.resolve({ data: { data: [] } }) : api.get('/machines').catch(() => ({ data: { data: [] } })),
      isWorker ? Promise.resolve({ data: { data: [] } }) : api.get('/workers').catch(() => ({ data: { data: [] } })),
    ]);
    setRows(p.data.data || []);
    setSummary(p.data.summary || {});
    setOrders(o.data.data || []);
    setMachines(m.data.data || []);
    setWorkers(w.data.data || []);
  }, [isWorker]);

  useEffect(() => { load(); }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await api.post('/production', form);
      showToast('Production logged!', 'success');
      setModal(false);
      load();
    } catch (err) { showToast(err.response?.data?.message || 'Error', 'danger'); }
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="fw-bold mb-0">{t('menu.production')}</h4>
        {!isWorker && (
          <button className="btn btn-sm btn-erp-primary" onClick={() => setModal(true)}>
            <i className="bi bi-plus-lg me-1" /> {t('modules.logProduction')}
          </button>
        )}
      </div>

      <div className="row g-3 mb-3">
        <div className="col-md-3"><div className="erp-stat-card"><div className="erp-stat-label">{t('common.daily')}</div><div className="erp-stat-value text-primary">{formatNumber(summary.dailyPieces)} pcs</div></div></div>
        <div className="col-md-3"><div className="erp-stat-card"><div className="erp-stat-label">{t('common.weekly')}</div><div className="erp-stat-value text-info">{formatNumber(summary.weeklyPieces)} pcs</div></div></div>
        <div className="col-md-3"><div className="erp-stat-card"><div className="erp-stat-label">{t('common.monthly')}</div><div className="erp-stat-value text-success">{formatNumber(summary.monthlyPieces)} pcs</div></div></div>
        <div className="col-md-3"><div className="erp-stat-card"><div className="erp-stat-label">{t('modules.wastageQty')}</div><div className="erp-stat-value text-danger">{formatNumber(summary.monthlyWastage)}</div></div></div>
      </div>

      <div className="erp-card p-3">
        <div className="table-responsive">
          <table className="table table-hover mb-0">
            <thead>
              <tr><th>{t('common.date')}</th><th>{t('modules.orderNumber')}</th><th>{t('menu.machines')}</th><th>{t('menu.workers')}</th><th className="text-end">{t('modules.goodPieces')}</th><th className="text-end">{t('modules.rejectedPieces')}</th><th className="text-end">{t('modules.wastageQty')}</th><th>{t('common.status')}</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id}>
                  <td>{formatDate(r.productionDate)}</td>
                  <td className="fw-semibold">{r.order?.orderNumber}</td>
                  <td>{r.machine?.machineNumber}</td>
                  <td>{r.worker?.name}</td>
                  <td className="text-end fw-bold text-success">{r.goodPieces}</td>
                  <td className="text-end text-danger">{r.rejectedPieces}</td>
                  <td className="text-end text-warning">{r.wastageQty}</td>
                  <td><span className="badge text-bg-success">{r.status}</span></td>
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
                <div className="modal-header"><h5 className="modal-title fs-6 fw-bold">{t('modules.logProduction')}</h5><button type="button" className="btn-close" onClick={() => setModal(false)} /></div>
                <div className="modal-body row g-3">
                  <div className="col-md-6"><label className="form-label small fw-semibold">{t('modules.orderNumber')} *</label><select className="form-select" required value={form.order} onChange={(e) => { const o = orders.find((x) => x._id === e.target.value); setForm({ ...form, order: e.target.value, design: o?.design?._id || '' }); }}><option value="">Select...</option>{orders.map((o) => <option key={o._id} value={o._id}>{o.orderNumber} — {o.design?.designName}</option>)}</select></div>
                  <div className="col-md-3"><label className="form-label small fw-semibold">Machine *</label><select className="form-select" required value={form.machine} onChange={(e) => setForm({ ...form, machine: e.target.value })}><option value="">Select...</option>{machines.map((m) => <option key={m._id} value={m._id}>{m.machineNumber}</option>)}</select></div>
                  <div className="col-md-3"><label className="form-label small fw-semibold">Worker *</label><select className="form-select" required value={form.worker} onChange={(e) => setForm({ ...form, worker: e.target.value })}><option value="">Select...</option>{workers.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}</select></div>
                  <div className="col-md-3"><label className="form-label small fw-semibold">{t('common.date')}</label><input type="date" className="form-control" value={form.productionDate} onChange={(e) => setForm({ ...form, productionDate: e.target.value })} /></div>
                  <div className="col-md-3"><label className="form-label small fw-semibold">{t('modules.pieces')} *</label><input type="number" className="form-control" required value={form.piecesProduced} onChange={(e) => setForm({ ...form, piecesProduced: Number(e.target.value) })} /></div>
                  <div className="col-md-3"><label className="form-label small fw-semibold">{t('modules.rejectedPieces')}</label><input type="number" className="form-control" value={form.rejectedPieces} onChange={(e) => setForm({ ...form, rejectedPieces: Number(e.target.value) })} /></div>
                  <div className="col-md-3"><label className="form-label small fw-semibold">{t('modules.wastageQty')}</label><input type="number" step="0.1" className="form-control" value={form.wastageQty} onChange={(e) => setForm({ ...form, wastageQty: Number(e.target.value) })} /></div>
                  <div className="col-md-6"><label className="form-label small fw-semibold">Fabric Used</label><input type="number" step="0.1" className="form-control" value={form.fabricUsed} onChange={(e) => setForm({ ...form, fabricUsed: Number(e.target.value) })} /></div>
                  <div className="col-md-6"><label className="form-label small fw-semibold">Thread Used</label><input type="number" step="0.1" className="form-control" value={form.threadUsed} onChange={(e) => setForm({ ...form, threadUsed: Number(e.target.value) })} /></div>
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
