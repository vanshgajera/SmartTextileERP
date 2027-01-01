import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useLang } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { formatINR } from '../utils/format';

const EMPTY = { machineName: '', machineNumber: '', machineType: 'multi_head', headCount: 12, numberOfNeedles: 9, dailyCapacityPieces: 100, status: 'active' };

export default function MachinesPage() {
  const { t } = useLang();
  const { showToast } = useToast();
  const { confirmDelete } = useConfirm();
  const [rows, setRows] = useState([]);
  const [modal, setModal] = useState(false);
  const [maintModal, setMaintModal] = useState(null);
  const [maintForm, setMaintForm] = useState({ description: '', cost: 0, technicianName: '' });
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    const { data } = await api.get('/machines');
    setRows(data.data || []);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) await api.put(`/machines/${editing._id}`, form);
      else await api.post('/machines', form);
      showToast(t('common.save'), 'success');
      setModal(false);
      load();
    } catch (err) { showToast(err.response?.data?.message || 'Error', 'danger'); }
  };

  const handleMaint = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/machines/${maintModal._id}/maintenance`, maintForm);
      showToast('Maintenance saved', 'success');
      setMaintModal(null);
      setMaintForm({ description: '', cost: 0, technicianName: '' });
      load();
    } catch (err) { showToast(err.response?.data?.message || 'Error', 'danger'); }
  };

  const badge = { active: 'success', idle: 'secondary', maintenance: 'warning', breakdown: 'danger' };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="fw-bold mb-0">{t('menu.machines')}</h4>
        <button className="btn btn-sm btn-erp-primary" onClick={() => { setEditing(null); setForm(EMPTY); setModal(true); }}>
          <i className="bi bi-plus-lg me-1" /> {t('modules.addMachine')}
        </button>
      </div>
      <div className="erp-card p-3">
        <div className="table-responsive">
          <table className="table table-hover mb-0">
            <thead>
              <tr><th>{t('modules.machineNumber')}</th><th>{t('common.name')}</th><th>{t('modules.machineType')}</th><th>{t('modules.heads')} / {t('modules.needles')}</th><th className="text-end">{t('modules.dailyProd')}</th><th className="text-end">{t('modules.maintenance')}</th><th>{t('common.status')}</th><th className="text-end">{t('common.actions')}</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id}>
                  <td className="fw-bold">{r.machineNumber}</td>
                  <td>{r.machineName}</td>
                  <td className="small">{r.machineType}</td>
                  <td>{r.headCount} / {r.numberOfNeedles}</td>
                  <td className="text-end">{r.dailyProduction} pcs</td>
                  <td className="text-end">{formatINR(r.totalMaintenanceCost)}</td>
                  <td><span className={`badge text-bg-${badge[r.status] || 'secondary'}`}>{r.status}</span></td>
                  <td className="text-end text-nowrap">
                    <button className="btn btn-sm btn-outline-warning me-1" onClick={() => setMaintModal(r)} title={t('modules.maintenance')}><i className="bi bi-wrench" /></button>
                    <button className="btn btn-sm btn-outline-primary me-1" onClick={() => { setEditing(r); setForm({ ...EMPTY, ...r }); setModal(true); }}><i className="bi bi-pencil" /></button>
                    <button className="btn btn-sm btn-outline-danger" onClick={async () => { if (await confirmDelete({ itemName: `${r.machineName} (${r.machineNumber})` })) { await api.delete(`/machines/${r._id}`); load(); } }}><i className="bi bi-trash" /></button>
                  </td>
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
                <div className="modal-header"><h5 className="modal-title fs-6 fw-bold">{editing ? t('common.edit') : t('modules.addMachine')}</h5><button type="button" className="btn-close" onClick={() => setModal(false)} /></div>
                <div className="modal-body row g-3">
                  <div className="col-6"><label className="form-label small fw-semibold">{t('modules.machineNumber')} *</label><input className="form-control text-uppercase" required value={form.machineNumber} onChange={(e) => setForm({ ...form, machineNumber: e.target.value })} /></div>
                  <div className="col-6"><label className="form-label small fw-semibold">{t('common.name')} *</label><input className="form-control" required value={form.machineName} onChange={(e) => setForm({ ...form, machineName: e.target.value })} /></div>
                  <div className="col-6"><label className="form-label small fw-semibold">{t('modules.machineType')}</label><select className="form-select" value={form.machineType} onChange={(e) => setForm({ ...form, machineType: e.target.value })}><option value="multi_head">Multi-Head</option><option value="single_head">Single-Head</option><option value="sequin">Sequin</option><option value="cording">Cording</option><option value="schiffli">Schiffli</option></select></div>
                  <div className="col-6"><label className="form-label small fw-semibold">{t('common.status')}</label><select className="form-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="active">Active</option><option value="idle">Idle</option><option value="maintenance">Maintenance</option><option value="breakdown">Breakdown</option></select></div>
                  <div className="col-6"><label className="form-label small fw-semibold">{t('modules.heads')}</label><input type="number" className="form-control" value={form.headCount} onChange={(e) => setForm({ ...form, headCount: Number(e.target.value) })} /></div>
                  <div className="col-6"><label className="form-label small fw-semibold">{t('modules.needles')}</label><input type="number" className="form-control" value={form.numberOfNeedles} onChange={(e) => setForm({ ...form, numberOfNeedles: Number(e.target.value) })} /></div>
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

      {maintModal && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <form onSubmit={handleMaint}>
                <div className="modal-header"><h5 className="modal-title fs-6 fw-bold">{t('modules.maintenance')}: {maintModal.machineNumber}</h5><button type="button" className="btn-close" onClick={() => setMaintModal(null)} /></div>
                <div className="modal-body row g-3">
                  <div className="col-12"><label className="form-label small fw-semibold">Description *</label><input className="form-control" required value={maintForm.description} onChange={(e) => setMaintForm({ ...maintForm, description: e.target.value })} /></div>
                  <div className="col-6"><label className="form-label small fw-semibold">Cost (₹)</label><input type="number" className="form-control" value={maintForm.cost} onChange={(e) => setMaintForm({ ...maintForm, cost: Number(e.target.value) })} /></div>
                  <div className="col-6"><label className="form-label small fw-semibold">Technician</label><input className="form-control" value={maintForm.technicianName} onChange={(e) => setMaintForm({ ...maintForm, technicianName: e.target.value })} /></div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setMaintModal(null)}>{t('common.cancel')}</button>
                  <button type="submit" className="btn btn-sm btn-warning">{t('common.save')}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
