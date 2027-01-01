import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useLang } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../utils/format';

export default function ConsumptionPage() {
  const { t } = useLang();
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [orders, setOrders] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ order: '', material: '', quantityIssued: 10, actualQuantityUsed: 9, quantityReturned: 0.5, status: 'closed' });

  const load = useCallback(async () => {
    const [c, o, m] = await Promise.all([api.get('/consumption'), api.get('/orders'), api.get('/materials')]);
    setRows(c.data.data || []);
    setOrders(o.data.data || []);
    setMaterials(m.data.data || []);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await api.post('/consumption', form);
      showToast('Inventory updated!', 'success');
      setModal(false);
      load();
    } catch (err) { showToast(err.response?.data?.message || 'Error', 'danger'); }
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="fw-bold mb-0">{t('menu.consumption')}</h4>
        <button className="btn btn-sm btn-erp-primary" onClick={() => setModal(true)}>
          <i className="bi bi-plus-lg me-1" /> {t('modules.issueMaterial')}
        </button>
      </div>
      <div className="erp-card p-3">
        <div className="table-responsive">
          <table className="table table-hover mb-0">
            <thead>
              <tr><th>{t('common.date')}</th><th>{t('modules.orderNumber')}</th><th>Material</th><th className="text-end">{t('modules.issued')}</th><th className="text-end">{t('modules.usedQty')}</th><th className="text-end">{t('modules.returned')}</th><th className="text-end">{t('modules.wastageQty')}</th><th>{t('common.status')}</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id}>
                  <td>{formatDate(r.issuedDate)}</td>
                  <td className="fw-semibold">{r.order?.orderNumber}</td>
                  <td>{r.material?.name}</td>
                  <td className="text-end">{r.quantityIssued} {r.material?.unit}</td>
                  <td className="text-end">{r.actualQuantityUsed}</td>
                  <td className="text-end text-success">{r.quantityReturned}</td>
                  <td className="text-end text-danger fw-bold">{r.wasteQuantity}</td>
                  <td><span className="badge text-bg-light border text-body">{r.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <form onSubmit={handleSave}>
                <div className="modal-header"><h5 className="modal-title fs-6 fw-bold">{t('modules.issueMaterial')}</h5><button type="button" className="btn-close" onClick={() => setModal(false)} /></div>
                <div className="modal-body row g-3">
                  <div className="col-12"><label className="form-label small fw-semibold">{t('modules.orderNumber')} *</label><select className="form-select" required value={form.order} onChange={(e) => setForm({ ...form, order: e.target.value })}><option value="">Select...</option>{orders.map((o) => <option key={o._id} value={o._id}>{o.orderNumber}</option>)}</select></div>
                  <div className="col-12"><label className="form-label small fw-semibold">Material *</label><select className="form-select" required value={form.material} onChange={(e) => setForm({ ...form, material: e.target.value })}><option value="">Select...</option>{materials.map((m) => <option key={m._id} value={m._id}>{m.name} (Avail: {m.availableStock} {m.unit})</option>)}</select></div>
                  <div className="col-4"><label className="form-label small fw-semibold">{t('modules.issued')}</label><input type="number" step="0.01" className="form-control" required value={form.quantityIssued} onChange={(e) => setForm({ ...form, quantityIssued: Number(e.target.value) })} /></div>
                  <div className="col-4"><label className="form-label small fw-semibold">{t('modules.usedQty')}</label><input type="number" step="0.01" className="form-control" value={form.actualQuantityUsed} onChange={(e) => setForm({ ...form, actualQuantityUsed: Number(e.target.value) })} /></div>
                  <div className="col-4"><label className="form-label small fw-semibold">{t('modules.returned')}</label><input type="number" step="0.01" className="form-control" value={form.quantityReturned} onChange={(e) => setForm({ ...form, quantityReturned: Number(e.target.value) })} /></div>
                  <div className="col-12 small alert alert-warning py-2 mb-0">Auto Wastage = Issued - Used - Returned = <strong>{(form.quantityIssued - form.actualQuantityUsed - form.quantityReturned).toFixed(2)}</strong></div>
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
