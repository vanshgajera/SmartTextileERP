import React, { useEffect, useState, useCallback } from 'react';
import api, { assetUrl } from '../services/api';
import { useLang } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { formatINR, formatNumber } from '../utils/format';

const EMPTY = { designName: '', designCode: '', category: 'saree', stitchCount: 25000, fabricType: 'Georgette', estimatedThreadConsumption: 200, designRate: 200, defaultGstRate: 5, hsnSacCode: '998821', description: '' };

export default function DesignsPage() {
  const { t } = useLang();
  const { showToast } = useToast();
  const { confirmDelete } = useConfirm();
  const [rows, setRows] = useState([]);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [imgFile, setImgFile] = useState(null);

  const load = useCallback(async () => {
    const { data } = await api.get('/designs');
    setRows(data.data || []);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => { if (v !== undefined && v !== null && k !== 'threadColors') fd.append(k, v); });
      if (imgFile) fd.append('designImage', imgFile);
      const cfg = { headers: { 'Content-Type': 'multipart/form-data' } };
      if (editing) await api.put(`/designs/${editing._id}`, fd, cfg);
      else await api.post('/designs', fd, cfg);
      showToast(t('common.save'), 'success');
      setModal(false);
      setImgFile(null);
      load();
    } catch (err) { showToast(err.response?.data?.message || 'Error', 'danger'); }
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="fw-bold mb-0">{t('menu.designs')}</h4>
        <button className="btn btn-sm btn-erp-primary" onClick={() => { setEditing(null); setForm(EMPTY); setImgFile(null); setModal(true); }}>
          <i className="bi bi-plus-lg me-1" /> {t('modules.addDesign')}
        </button>
      </div>
      <div className="row g-3">
        {rows.map((r) => (
          <div className="col-md-6 col-xl-4" key={r._id}>
            <div className="erp-card overflow-hidden h-100">
              <div className="bg-body-tertiary d-flex align-items-center justify-content-center" style={{ height: 150 }}>
                {r.designImage ? <img src={assetUrl(r.designImage)} alt={r.designName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <i className="bi bi-palette2 display-4 text-primary opacity-50" />}
              </div>
              <div className="p-3">
                <div className="d-flex justify-content-between align-items-start">
                  <div>
                    <div className="fw-bold">{r.designName}</div>
                    <small className="text-muted">{r.designCode} &bull; {r.category}</small>
                  </div>
                  <span className="badge text-bg-primary">{formatINR(r.designRate)}</span>
                </div>
                <div className="small text-muted mt-2">
                  <div><strong>{t('modules.stitchCount')}:</strong> {formatNumber(r.stitchCount)}</div>
                  <div><strong>{t('modules.fabricType')}:</strong> {r.fabricType} &bull; GST {r.defaultGstRate}%</div>
                </div>
                <div className="d-flex gap-1 mt-2">
                  {(r.threadColors || []).map((c, i) => <span key={i} title={c.colorName} className="rounded-circle border" style={{ width: 16, height: 16, backgroundColor: c.hexCode }} />)}
                </div>
                <div className="d-flex justify-content-end gap-1 mt-3">
                  <button className="btn btn-sm btn-outline-primary" onClick={() => { setEditing(r); setForm({ ...EMPTY, ...r }); setModal(true); }}><i className="bi bi-pencil" /></button>
                  <button className="btn btn-sm btn-outline-danger" onClick={async () => { if (await confirmDelete({ itemName: `${r.designName} (${r.designCode})` })) { await api.delete(`/designs/${r._id}`); load(); } }}><i className="bi bi-trash" /></button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {modal && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content">
              <form onSubmit={handleSave}>
                <div className="modal-header"><h5 className="modal-title fs-6 fw-bold">{editing ? t('common.edit') : t('modules.addDesign')}</h5><button type="button" className="btn-close" onClick={() => setModal(false)} /></div>
                <div className="modal-body row g-3">
                  <div className="col-md-6"><label className="form-label small fw-semibold">{t('common.name')} *</label><input className="form-control" required value={form.designName} onChange={(e) => setForm({ ...form, designName: e.target.value })} /></div>
                  <div className="col-md-3"><label className="form-label small fw-semibold">{t('modules.designCode')} *</label><input className="form-control text-uppercase" required value={form.designCode} onChange={(e) => setForm({ ...form, designCode: e.target.value })} /></div>
                  <div className="col-md-3"><label className="form-label small fw-semibold">{t('common.category')}</label><select className="form-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option value="saree">Saree</option><option value="lehenga">Lehenga</option><option value="kurti">Kurti</option><option value="dupatta">Dupatta</option><option value="blouse">Blouse</option><option value="suit">Suit</option></select></div>
                  <div className="col-md-4"><label className="form-label small fw-semibold">{t('modules.stitchCount')} *</label><input type="number" className="form-control" required value={form.stitchCount} onChange={(e) => setForm({ ...form, stitchCount: Number(e.target.value) })} /></div>
                  <div className="col-md-4"><label className="form-label small fw-semibold">{t('modules.designRate')} *</label><input type="number" className="form-control" required value={form.designRate} onChange={(e) => setForm({ ...form, designRate: Number(e.target.value) })} /></div>
                  <div className="col-md-4"><label className="form-label small fw-semibold">GST %</label><select className="form-select" value={form.defaultGstRate} onChange={(e) => setForm({ ...form, defaultGstRate: Number(e.target.value) })}><option value={0}>0%</option><option value={5}>5%</option><option value={12}>12%</option><option value={18}>18%</option></select></div>
                  <div className="col-md-6"><label className="form-label small fw-semibold">{t('modules.fabricType')}</label><input className="form-control" value={form.fabricType} onChange={(e) => setForm({ ...form, fabricType: e.target.value })} /></div>
                  <div className="col-md-6"><label className="form-label small fw-semibold">Image Upload</label><input type="file" accept="image/*" className="form-control" onChange={(e) => setImgFile(e.target.files?.[0] || null)} /></div>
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
