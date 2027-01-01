import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useLang } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { formatINR } from '../utils/format';

export default function MaterialsPage({ mode = 'fabric' }) {
  const isFabric = mode === 'fabric';
  const { t } = useLang();
  const { showToast } = useToast();
  const { confirmDelete } = useConfirm();

  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const empty = {
    category: isFabric ? 'fabric' : 'thread',
    sku: '', name: '', fabricType: '', fabricQuality: '', brand: '', color: '', widthInches: 44,
    unit: isFabric ? 'meter' : 'cone', openingStock: 0, minimumStockAlert: 20, purchaseRate: 0, defaultGstRate: isFabric ? 5 : 12,
  };
  const [form, setForm] = useState(empty);

  const load = useCallback(async () => {
    const { data } = await api.get('/materials', {
      params: { category: isFabric ? 'fabric' : 'thread,zari,needle,other', search },
    });
    setRows(data.data || []);
  }, [isFabric, search]);

  useEffect(() => { load(); }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) await api.put(`/materials/${editing._id}`, form);
      else await api.post('/materials', form);
      showToast(t('common.save'), 'success');
      setModal(false);
      load();
    } catch (err) { showToast(err.response?.data?.message || 'Error', 'danger'); }
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="fw-bold mb-0">{isFabric ? t('menu.fabrics') : t('menu.threads')}</h4>
        <button className="btn btn-sm btn-erp-primary" onClick={() => { setEditing(null); setForm(empty); setModal(true); }}>
          <i className="bi bi-plus-lg me-1" /> {isFabric ? t('modules.addFabric') : t('modules.addMaterial')}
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
                <th>{isFabric ? t('modules.fabricType') : t('common.brand')}</th>
                <th>{t('common.color')}</th>
                <th className="text-end">{t('modules.openingStock')}</th>
                <th className="text-end">{t('modules.purchasedQty')}</th>
                <th className="text-end">{t('modules.usedQty')}</th>
                <th className="text-end">{t('modules.wastageQty')}</th>
                <th className="text-end">{t('modules.availableStock')}</th>
                <th className="text-end">{t('modules.stockValue')}</th>
                <th className="text-end">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? <tr><td colSpan="10" className="text-center text-muted py-4">{t('common.noData')}</td></tr>
                : rows.map((r) => {
                  const low = r.availableStock <= r.minimumStockAlert;
                  return (
                    <tr key={r._id}>
                      <td className="fw-semibold">{r.name}<div className="small text-muted fw-normal">{r.sku} &bull; {r.category}</div></td>
                      <td className="small">{isFabric ? `${r.fabricType || '-'} ${r.fabricQuality || ''}` : r.brand || '-'}</td>
                      <td className="small">{r.color || '-'}</td>
                      <td className="text-end">{r.openingStock}</td>
                      <td className="text-end">{r.purchasedQty}</td>
                      <td className="text-end">{r.usedQty}</td>
                      <td className="text-end text-warning">{r.wastageQty}</td>
                      <td className={`text-end fw-bold ${low ? 'text-danger' : 'text-success'}`}>
                        {r.availableStock} {r.unit} {low && <i className="bi bi-exclamation-triangle-fill ms-1" title="Low Stock" />}
                      </td>
                      <td className="text-end">{formatINR(r.stockValue)}</td>
                      <td className="text-end text-nowrap">
                        <button className="btn btn-sm btn-outline-primary me-1" onClick={() => { setEditing(r); setForm({ ...empty, ...r }); setModal(true); }}><i className="bi bi-pencil" /></button>
                        <button className="btn btn-sm btn-outline-danger" onClick={async () => { if (await confirmDelete({ itemName: r.name })) { await api.delete(`/materials/${r._id}`); load(); } }}><i className="bi bi-trash" /></button>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content">
              <form onSubmit={handleSave}>
                <div className="modal-header"><h5 className="modal-title fs-6 fw-bold">{editing ? t('common.edit') : (isFabric ? t('modules.addFabric') : t('modules.addMaterial'))}</h5><button type="button" className="btn-close" onClick={() => setModal(false)} /></div>
                <div className="modal-body row g-3">
                  {!isFabric && (
                    <div className="col-md-4"><label className="form-label small fw-semibold">{t('common.category')}</label><select className="form-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option value="thread">Thread</option><option value="zari">Zari</option><option value="needle">Needle</option><option value="other">Other</option></select></div>
                  )}
                  <div className="col-md-5"><label className="form-label small fw-semibold">{t('common.name')} *</label><input className="form-control" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                  <div className="col-md-3"><label className="form-label small fw-semibold">SKU</label><input className="form-control text-uppercase" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} /></div>
                  <div className="col-md-4"><label className="form-label small fw-semibold">{t('common.color')}</label><input className="form-control" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} /></div>
                  {isFabric ? (
                    <div className="col-md-4"><label className="form-label small fw-semibold">{t('modules.fabricType')}</label><input className="form-control" value={form.fabricType} onChange={(e) => setForm({ ...form, fabricType: e.target.value })} /></div>
                  ) : (
                    <div className="col-md-4"><label className="form-label small fw-semibold">{t('common.brand')}</label><input className="form-control" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></div>
                  )}
                  <div className="col-md-4"><label className="form-label small fw-semibold">{t('common.unit')}</label><select className="form-select" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}><option value="meter">Meter</option><option value="kg">KG</option><option value="piece">Piece</option><option value="cone">Cone</option><option value="spool">Spool</option><option value="box">Box</option></select></div>
                  <div className="col-md-4"><label className="form-label small fw-semibold">{t('modules.openingStock')}</label><input type="number" className="form-control" value={form.openingStock} onChange={(e) => setForm({ ...form, openingStock: Number(e.target.value) })} /></div>
                  <div className="col-md-4"><label className="form-label small fw-semibold">{t('common.rate')} (₹)</label><input type="number" className="form-control" value={form.purchaseRate} onChange={(e) => setForm({ ...form, purchaseRate: Number(e.target.value) })} /></div>
                  <div className="col-md-4"><label className="form-label small fw-semibold">{t('modules.minStockAlert')}</label><input type="number" className="form-control" value={form.minimumStockAlert} onChange={(e) => setForm({ ...form, minimumStockAlert: Number(e.target.value) })} /></div>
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
