import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useLang } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { formatINR, formatDate } from '../utils/format';

export default function PurchasesPage() {
  const { t } = useLang();
  const { showToast } = useToast();
  const { confirmDelete } = useConfirm();
  const [rows, setRows] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ supplier: '', supplierInvoiceNo: '', purchaseDate: new Date().toISOString().slice(0, 10), material: '', quantity: 100, rate: 100, discountPercent: 0, gstRate: 5, paidAmount: 0 });
  const [file, setFile] = useState(null);

  const load = useCallback(async () => {
    const [p, s, m] = await Promise.all([api.get('/purchases'), api.get('/suppliers'), api.get('/materials')]);
    setRows(p.data.data || []);
    setSuppliers(s.data.data || []);
    setMaterials(m.data.data || []);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        supplier: form.supplier,
        supplierInvoiceNo: form.supplierInvoiceNo,
        purchaseDate: form.purchaseDate,
        paidAmount: Number(form.paidAmount) || 0,
        items: [{ material: form.material, quantity: Number(form.quantity), rate: Number(form.rate), discountPercent: Number(form.discountPercent), gstRate: Number(form.gstRate) }],
      };
      const fd = new FormData();
      fd.append('data', JSON.stringify(payload));
      if (file) fd.append('invoiceAttachment', file);
      await api.post('/purchases', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      showToast('Purchase recorded & stock updated!', 'success');
      setModal(false);
      setFile(null);
      load();
    } catch (err) { showToast(err.response?.data?.message || 'Error', 'danger'); }
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="fw-bold mb-0">{t('menu.purchases')}</h4>
        <button className="btn btn-sm btn-erp-primary" onClick={() => setModal(true)}>
          <i className="bi bi-plus-lg me-1" /> {t('modules.newPurchase')}
        </button>
      </div>
      <div className="erp-card p-3">
        <div className="table-responsive">
          <table className="table table-hover mb-0">
            <thead>
              <tr><th>{t('modules.purchaseNumber')}</th><th>{t('modules.supplier')}</th><th>{t('common.date')}</th><th className="text-end">Taxable</th><th className="text-end">GST</th><th className="text-end">{t('common.total')}</th><th>{t('common.status')}</th><th className="text-end">{t('common.actions')}</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id}>
                  <td className="fw-bold">{r.purchaseNumber}</td>
                  <td>{r.supplier?.name || '-'}</td>
                  <td>{formatDate(r.purchaseDate)}</td>
                  <td className="text-end">{formatINR(r.taxableValue)}</td>
                  <td className="text-end small">{formatINR((r.totalCgst || 0) + (r.totalSgst || 0) + (r.totalIgst || 0))}</td>
                  <td className="text-end fw-semibold">{formatINR(r.grandTotal)}</td>
                  <td><span className={`badge text-bg-${r.paymentStatus === 'paid' ? 'success' : r.paymentStatus === 'partial' ? 'warning' : 'danger'}`}>{r.paymentStatus}</span></td>
                  <td className="text-end"><button className="btn btn-sm btn-outline-danger" onClick={async () => { if (await confirmDelete({ itemName: r.purchaseNumber })) { await api.delete(`/purchases/${r._id}`); load(); } }}><i className="bi bi-trash" /></button></td>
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
                <div className="modal-header"><h5 className="modal-title fs-6 fw-bold">{t('modules.newPurchase')}</h5><button type="button" className="btn-close" onClick={() => setModal(false)} /></div>
                <div className="modal-body row g-3">
                  <div className="col-md-6"><label className="form-label small fw-semibold">{t('modules.supplier')} *</label><select className="form-select" required value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })}><option value="">Select...</option>{suppliers.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.state})</option>)}</select></div>
                  <div className="col-md-3"><label className="form-label small fw-semibold">{t('common.date')}</label><input type="date" className="form-control" value={form.purchaseDate} onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })} /></div>
                  <div className="col-md-3"><label className="form-label small fw-semibold">Bill No.</label><input className="form-control" value={form.supplierInvoiceNo} onChange={(e) => setForm({ ...form, supplierInvoiceNo: e.target.value })} /></div>
                  <div className="col-md-6"><label className="form-label small fw-semibold">Material *</label><select className="form-select" required value={form.material} onChange={(e) => { const m = materials.find((x) => x._id === e.target.value); setForm({ ...form, material: e.target.value, rate: m?.purchaseRate || 0, gstRate: m?.defaultGstRate || 5 }); }}><option value="">Select...</option>{materials.map((m) => <option key={m._id} value={m._id}>{m.name} ({m.unit})</option>)}</select></div>
                  <div className="col-md-3"><label className="form-label small fw-semibold">{t('common.quantity')}</label><input type="number" className="form-control" required min="0.01" step="0.01" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div>
                  <div className="col-md-3"><label className="form-label small fw-semibold">{t('common.rate')} (₹)</label><input type="number" className="form-control" required min="0" step="0.01" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} /></div>
                  <div className="col-md-3"><label className="form-label small fw-semibold">Discount %</label><input type="number" className="form-control" value={form.discountPercent} onChange={(e) => setForm({ ...form, discountPercent: e.target.value })} /></div>
                  <div className="col-md-3"><label className="form-label small fw-semibold">GST %</label><select className="form-select" value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: e.target.value })}><option value={0}>0%</option><option value={5}>5%</option><option value={12}>12%</option><option value={18}>18%</option><option value={28}>28%</option></select></div>
                  <div className="col-md-3"><label className="form-label small fw-semibold">{t('common.paid')} (₹)</label><input type="number" className="form-control" value={form.paidAmount} onChange={(e) => setForm({ ...form, paidAmount: e.target.value })} /></div>
                  <div className="col-md-3"><label className="form-label small fw-semibold">Invoice File</label><input type="file" className="form-control" onChange={(e) => setFile(e.target.files?.[0] || null)} /></div>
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
