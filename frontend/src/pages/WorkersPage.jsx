import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useLang } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { formatINR, formatDate, formatNumber } from '../utils/format';
import { exportToExcel, exportTableToPDF } from '../utils/exportUtils';

const EMPTY = { name: '', mobile: '', address: '', skillRole: 'operator', salaryType: 'monthly', monthlySalary: 0, dailySalary: 0, perPieceRate: 0, status: 'active' };

const currentMonthStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

export default function WorkersPage() {
  const { t } = useLang();
  const { showToast } = useToast();
  const { confirmDelete } = useConfirm();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(false);
  const [attModal, setAttModal] = useState(null);
  const [attForm, setAttForm] = useState({ date: new Date().toISOString().slice(0, 10), status: 'present', overtimeHours: 0 });
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);

  // Worker Daily Production Details Modal state
  const [prodWorker, setProdWorker] = useState(null);
  const [prodMonth, setProdMonth] = useState(currentMonthStr());
  const [prodData, setProdData] = useState(null);
  const [prodLoading, setProdLoading] = useState(false);
  const [prodTab, setProdTab] = useState('entries');
  const [showAddProd, setShowAddProd] = useState(false);
  const [orders, setOrders] = useState([]);
  const [machines, setMachines] = useState([]);
  const [prodForm, setProdForm] = useState({
    order: '',
    machine: '',
    productionDate: new Date().toISOString().slice(0, 10),
    shift: 'day',
    startTime: '09:00',
    endTime: '18:00',
    framesProduced: 4,
    fabricUsed: 0,
    threadUsed: 0,
    wastageQty: 0,
    status: 'completed',
    notes: '',
  });

  const load = useCallback(async () => {
    const { data } = await api.get('/workers', { params: { search } });
    setRows(data.data || []);
  }, [search]);

  useEffect(() => { load(); }, [load]);

  const loadWorkerProduction = useCallback(async (workerId, monthVal) => {
    setProdLoading(true);
    try {
      const { data } = await api.get(`/workers/${workerId}/daily-production`, {
        params: { month: monthVal },
      });
      setProdData(data);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load production details', 'danger');
    } finally {
      setProdLoading(false);
    }
  }, [showToast]);

  const openDailyProduction = async (worker) => {
    setProdWorker(worker);
    setProdTab('entries');
    setShowAddProd(false);
    setProdMonth(currentMonthStr());
    await loadWorkerProduction(worker._id, currentMonthStr());
    try {
      const [oRes, mRes] = await Promise.all([api.get('/orders'), api.get('/machines')]);
      setOrders(oRes.data.data || []);
      setMachines(mRes.data.data || []);
    } catch {
      // ignore if user doesn't have list permissions
    }
  };

  useEffect(() => {
    if (prodWorker) loadWorkerProduction(prodWorker._id, prodMonth);
  }, [prodMonth, prodWorker, loadWorkerProduction]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) await api.put(`/workers/${editing._id}`, form);
      else await api.post('/workers', form);
      showToast(t('common.save'), 'success');
      setModal(false);
      load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Error', 'danger');
    }
  };

  const handleMarkAtt = async (e) => {
    e.preventDefault();
    try {
      await api.post('/workers/attendance', { workerId: attModal._id, ...attForm });
      showToast('Attendance marked', 'success');
      setAttModal(null);
      load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Error', 'danger');
    }
  };

  const handleAddDailyProd = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/workers/${prodWorker._id}/daily-production`, prodForm);
      showToast(`Saved ${prodForm.framesProduced} frame(s)!`, 'success');
      setShowAddProd(false);
      setProdForm((prev) => ({ ...prev, framesProduced: 4, fabricUsed: 0, threadUsed: 0, wastageQty: 0, notes: '' }));
      loadWorkerProduction(prodWorker._id, prodMonth);
      load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Error saving production', 'danger');
    }
  };

  const exportProdExcel = () => {
    const list = (prodData?.records || []).map((r) => ({
      Date: formatDate(r.productionDate),
      Order: r.order?.orderNumber || '-',
      Design: r.design?.designName || '-',
      Machine: r.machine?.machineNumber || '-',
      Shift: r.shift,
      Frames: r.frames,
      Stitches: r.totalStitchCount,
      FabricUsed: r.fabricUsed,
      ThreadUsed: r.threadUsed,
      Wastage: r.wastageQty,
      Status: r.status,
    }));
    exportToExcel(list, prodWorker?.name || 'WorkerProd', `Worker-Frames-${prodWorker?.workerCode}-${prodMonth}.xlsx`);
  };

  const exportProdPDF = () => {
    const columns = ['Date', 'Order', 'Design', 'Machine', 'Shift', 'Frames', 'Stitches', 'Fabric/Thread', 'Wastage'];
    const pdfRows = (prodData?.records || []).map((r) => [
      formatDate(r.productionDate),
      r.order?.orderNumber || '-',
      r.design?.designName || '-',
      r.machine?.machineNumber || '-',
      r.shift,
      r.frames,
      formatNumber(r.totalStitchCount),
      `${r.fabricUsed} / ${r.threadUsed}`,
      r.wastageQty,
    ]);
    exportTableToPDF({
      title: `Embroidery Worker Daily Frames — ${prodWorker?.name} (${prodWorker?.workerCode})`,
      subtitle: `Month: ${prodMonth} | Total Frames: ${prodData?.summary?.totalFrames || 0} | Avg/Day: ${prodData?.summary?.avgFramesPerDay || 0}`,
      columns,
      rows: pdfRows,
      filename: `Worker-Frames-${prodWorker?.workerCode}-${prodMonth}.pdf`,
    });
  };

  const sum = prodData?.summary || {};

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="fw-bold mb-0">{t('menu.workers')}</h4>
        <button className="btn btn-sm btn-erp-primary" onClick={() => { setEditing(null); setForm(EMPTY); setModal(true); }}>
          <i className="bi bi-plus-lg me-1" /> {t('modules.addWorker')}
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
                <th>{t('common.mobile')}</th>
                <th>{t('modules.salaryType')}</th>
                <th className="text-end">{t('modules.frames')}</th>
                <th className="text-end">{t('modules.markAttendance')}</th>
                <th className="text-end">{t('modules.advanceBalance')}</th>
                <th className="text-end">{t('modules.remainingSalary')}</th>
                <th className="text-end">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id}>
                  <td className="fw-semibold">{r.name}<div className="small text-muted fw-normal">{r.workerCode} &bull; {r.skillRole}</div></td>
                  <td>{r.mobile}</td>
                  <td><span className="badge text-bg-light border text-body">{r.salaryType}</span></td>
                  <td className="text-end fw-bold text-primary">{formatNumber(r.framesProduced || r.piecesProduced)} {t('modules.frames')}</td>
                  <td className="text-end small">P:{r.presentDays} H:{r.halfDays} A:{r.absentDays}</td>
                  <td className="text-end">{formatINR(r.advanceBalance)}</td>
                  <td className="text-end fw-semibold text-success">{formatINR(r.remainingSalary)}</td>
                  <td className="text-end text-nowrap">
                    <button
                      className="btn btn-sm btn-outline-info me-1"
                      onClick={() => openDailyProduction(r)}
                      title={t('modules.dailyProductionDetails')}
                    >
                      <i className="bi bi-clipboard-data" />
                    </button>
                    <button className="btn btn-sm btn-outline-success me-1" onClick={() => setAttModal(r)} title={t('modules.markAttendance')}>
                      <i className="bi bi-calendar-check" />
                    </button>
                    <button className="btn btn-sm btn-outline-primary me-1" onClick={() => { setEditing(r); setForm({ ...EMPTY, ...r }); setModal(true); }} title={t('common.edit')}>
                      <i className="bi bi-pencil" />
                    </button>
                    <button className="btn btn-sm btn-outline-danger" onClick={async () => { if (await confirmDelete({ itemName: `${r.name} (${r.workerCode})` })) { await api.delete(`/workers/${r._id}`); load(); } }} title={t('common.delete')}>
                      <i className="bi bi-trash" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Worker Modal */}
      {modal && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content">
              <form onSubmit={handleSave}>
                <div className="modal-header"><h5 className="modal-title fs-6 fw-bold">{editing ? t('common.edit') : t('modules.addWorker')}</h5><button type="button" className="btn-close" onClick={() => setModal(false)} /></div>
                <div className="modal-body row g-3">
                  <div className="col-md-6"><label className="form-label small fw-semibold">{t('common.name')} *</label><input className="form-control" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                  <div className="col-md-6"><label className="form-label small fw-semibold">{t('common.mobile')} *</label><input className="form-control" required value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} /></div>
                  <div className="col-md-4"><label className="form-label small fw-semibold">{t('modules.salaryType')}</label><select className="form-select" value={form.salaryType} onChange={(e) => setForm({ ...form, salaryType: e.target.value })}><option value="monthly">{t('modules.monthlySalary')}</option><option value="daily">{t('modules.dailySalary')}</option><option value="per_piece">{t('modules.perPieceRate')}</option></select></div>
                  <div className="col-md-4"><label className="form-label small fw-semibold">{t('modules.monthlySalary')}</label><input type="number" className="form-control" value={form.monthlySalary} onChange={(e) => setForm({ ...form, monthlySalary: Number(e.target.value) })} /></div>
                  <div className="col-md-4"><label className="form-label small fw-semibold">{t('modules.dailySalary')}</label><input type="number" className="form-control" value={form.dailySalary} onChange={(e) => setForm({ ...form, dailySalary: Number(e.target.value) })} /></div>
                  <div className="col-md-4"><label className="form-label small fw-semibold">{t('modules.perPieceRate')}</label><input type="number" className="form-control" value={form.perPieceRate} onChange={(e) => setForm({ ...form, perPieceRate: Number(e.target.value) })} /></div>
                  <div className="col-md-8"><label className="form-label small fw-semibold">{t('common.address')}</label><input className="form-control" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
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

      {/* Attendance Modal */}
      {attModal && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <form onSubmit={handleMarkAtt}>
                <div className="modal-header"><h5 className="modal-title fs-6 fw-bold">{t('modules.markAttendance')}: {attModal.name}</h5><button type="button" className="btn-close" onClick={() => setAttModal(null)} /></div>
                <div className="modal-body row g-3">
                  <div className="col-6"><label className="form-label small fw-semibold">{t('common.date')}</label><input type="date" className="form-control" required value={attForm.date} onChange={(e) => setAttForm({ ...attForm, date: e.target.value })} /></div>
                  <div className="col-6"><label className="form-label small fw-semibold">{t('common.status')}</label><select className="form-select" value={attForm.status} onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}><option value="present">Present</option><option value="half_day">Half Day</option><option value="absent">Absent</option><option value="leave">Leave</option></select></div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setAttModal(null)}>{t('common.cancel')}</button>
                  <button type="submit" className="btn btn-sm btn-success">{t('common.save')}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Embroidery Worker Daily Production Details Modal */}
      {prodWorker && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.6)', overflowY: 'auto' }}>
          <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
            <div className="modal-content">
              <div className="modal-header">
                <div>
                  <h5 className="modal-title fs-6 fw-bold mb-0">
                    <i className="bi bi-clipboard-data text-primary me-2" />
                    {t('modules.dailyProductionDetails')} — {prodWorker.name} ({prodWorker.workerCode})
                  </h5>
                  <small className="text-muted">{prodWorker.skillRole} &bull; {prodWorker.salaryType} {prodWorker.salaryType === 'per_piece' ? `(₹${prodWorker.perPieceRate}/pc)` : ''}</small>
                </div>
                <button type="button" className="btn-close" onClick={() => setProdWorker(null)} />
              </div>

              <div className="modal-body">
                {/* Toolbar */}
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                  <div className="d-flex align-items-center gap-2">
                    <input type="month" className="form-control form-control-sm" style={{ width: 165 }} value={prodMonth} onChange={(e) => setProdMonth(e.target.value)} />
                    <button className="btn btn-sm btn-erp-primary" onClick={() => setShowAddProd((p) => !p)}>
                      <i className="bi bi-plus-circle me-1" /> {t('modules.addDailyProduction')}
                    </button>
                  </div>
                  <div className="d-flex gap-2">
                    <button className="btn btn-sm btn-success" onClick={exportProdExcel}><i className="bi bi-file-earmark-excel me-1" />{t('common.exportExcel')}</button>
                    <button className="btn btn-sm btn-danger" onClick={exportProdPDF}><i className="bi bi-file-earmark-pdf me-1" />{t('common.exportPdf')}</button>
                  </div>
                </div>

                {/* Inline Add Daily Production Form */}
                {showAddProd && (
                  <form onSubmit={handleAddDailyProd} className="border rounded p-3 mb-3 bg-body-tertiary">
                    <div className="row g-2">
                      <div className="col-md-4">
                        <label className="form-label small fw-semibold">{t('modules.orderNumber')} *</label>
                        <select className="form-select form-select-sm" required value={prodForm.order} onChange={(e) => setProdForm({ ...prodForm, order: e.target.value })}>
                          <option value="">Select Order...</option>
                          {orders.map((o) => <option key={o._id} value={o._id}>{o.orderNumber} — {o.design?.designName}</option>)}
                        </select>
                      </div>
                      <div className="col-md-3">
                        <label className="form-label small fw-semibold">{t('menu.machines')} *</label>
                        <select className="form-select form-select-sm" required value={prodForm.machine} onChange={(e) => setProdForm({ ...prodForm, machine: e.target.value })}>
                          <option value="">Select Machine...</option>
                          {machines.map((m) => <option key={m._id} value={m._id}>{m.machineNumber} ({m.machineName})</option>)}
                        </select>
                      </div>
                      <div className="col-md-3">
                        <label className="form-label small fw-semibold">{t('common.date')} *</label>
                        <input type="date" className="form-control form-control-sm" required value={prodForm.productionDate} onChange={(e) => setProdForm({ ...prodForm, productionDate: e.target.value })} />
                      </div>
                      <div className="col-md-2">
                        <label className="form-label small fw-semibold">{t('modules.shift')}</label>
                        <select className="form-select form-select-sm" value={prodForm.shift} onChange={(e) => setProdForm({ ...prodForm, shift: e.target.value })}>
                          <option value="day">Day</option>
                          <option value="night">Night</option>
                          <option value="general">General</option>
                        </select>
                      </div>
                      <div className="col-md-3">
                        <label className="form-label small fw-semibold">{t('modules.frames')} (e.g. 4, 3.5) *</label>
                        <input
                          type="number"
                          step="0.1"
                          min="0.1"
                          className="form-control form-control-sm fw-bold"
                          required
                          placeholder="e.g. 3.5 or 4"
                          value={prodForm.framesProduced}
                          onChange={(e) => setProdForm({ ...prodForm, framesProduced: e.target.value })}
                        />
                      </div>
                      <div className="col-md-2">
                        <label className="form-label small fw-semibold">Fabric Used</label>
                        <input type="number" step="0.1" className="form-control form-control-sm" value={prodForm.fabricUsed} onChange={(e) => setProdForm({ ...prodForm, fabricUsed: Number(e.target.value) })} />
                      </div>
                      <div className="col-md-2">
                        <label className="form-label small fw-semibold">Thread Used</label>
                        <input type="number" step="0.1" className="form-control form-control-sm" value={prodForm.threadUsed} onChange={(e) => setProdForm({ ...prodForm, threadUsed: Number(e.target.value) })} />
                      </div>
                      <div className="col-md-2">
                        <label className="form-label small fw-semibold">{t('modules.wastageQty')}</label>
                        <input type="number" step="0.1" className="form-control form-control-sm" value={prodForm.wastageQty} onChange={(e) => setProdForm({ ...prodForm, wastageQty: Number(e.target.value) })} />
                      </div>
                      <div className="col-md-3 d-flex align-items-end gap-1">
                        <button type="submit" className="btn btn-sm btn-success flex-grow-1">{t('common.save')}</button>
                        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setShowAddProd(false)}>{t('common.cancel')}</button>
                      </div>
                    </div>
                  </form>
                )}

                {/* 4 KPI Summary Cards (Frames-focused, NO rejected pcs) */}
                <div className="row g-2 mb-3">
                  <div className="col-6 col-md-3">
                    <div className="erp-stat-card py-2">
                      <div className="erp-stat-label">{t('modules.totalFrames')}</div>
                      <div className="erp-stat-value text-success">{formatNumber(sum.totalFrames)} {t('modules.frames')}</div>
                      {prodWorker.salaryType === 'per_piece' && <div className="erp-stat-sub">Earned: {formatINR(sum.perPieceEarned)}</div>}
                    </div>
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="erp-stat-card py-2">
                      <div className="erp-stat-label">{t('modules.totalStitches')}</div>
                      <div className="erp-stat-value text-primary">{formatNumber(sum.totalStitches)}</div>
                      <div className="erp-stat-sub">{t('modules.totalShifts')}: {sum.totalShifts || 0}</div>
                    </div>
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="erp-stat-card py-2">
                      <div className="erp-stat-label">{t('modules.wastageQty')}</div>
                      <div className="erp-stat-value text-warning">{formatNumber(sum.totalWastage)}</div>
                      <div className="erp-stat-sub">F: {sum.totalFabric || 0} &bull; T: {sum.totalThread || 0}</div>
                    </div>
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="erp-stat-card py-2">
                      <div className="erp-stat-label">{t('modules.activeDays')} / {t('modules.avgFramesPerDay')}</div>
                      <div className="erp-stat-value text-info">{sum.activeDays || 0}d / {sum.avgFramesPerDay || 0}</div>
                    </div>
                  </div>
                </div>

                {/* View Tabs */}
                <ul className="nav nav-tabs nav-sm mb-2">
                  <li className="nav-item">
                    <button className={`nav-link py-1 px-3 small ${prodTab === 'entries' ? 'active fw-bold' : ''}`} onClick={() => setProdTab('entries')}>
                      {t('modules.allEntries')} ({prodData?.records?.length || 0})
                    </button>
                  </li>
                  <li className="nav-item">
                    <button className={`nav-link py-1 px-3 small ${prodTab === 'summary' ? 'active fw-bold' : ''}`} onClick={() => setProdTab('summary')}>
                      {t('modules.dayWiseSummary')} ({prodData?.dailySummary?.length || 0})
                    </button>
                  </li>
                </ul>

                {prodLoading ? (
                  <div className="text-center py-4">{t('common.loading')}</div>
                ) : prodTab === 'entries' ? (
                  <div className="table-responsive border rounded">
                    <table className="table table-sm table-hover mb-0">
                      <thead className="table-light">
                        <tr>
                          <th>{t('common.date')}</th>
                          <th>{t('modules.orderNumber')}</th>
                          <th>{t('modules.design')}</th>
                          <th>{t('menu.machines')}</th>
                          <th>{t('modules.shift')}</th>
                          <th className="text-end">{t('modules.frames')}</th>
                          <th className="text-end">{t('modules.totalStitches')}</th>
                          <th className="text-end">Fabric / Thread</th>
                          <th className="text-end">{t('modules.wastageQty')}</th>
                          <th>{t('common.status')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(prodData?.records || []).length === 0 ? (
                          <tr><td colSpan="10" className="text-center text-muted py-4">{t('common.noData')}</td></tr>
                        ) : (
                          prodData.records.map((r) => (
                            <tr key={r._id}>
                              <td>{formatDate(r.productionDate)}</td>
                              <td className="fw-semibold">{r.order?.orderNumber || '-'}</td>
                              <td>{r.design?.designName || '-'} <span className="text-muted small">({r.design?.designCode})</span></td>
                              <td>{r.machine?.machineNumber || '-'}</td>
                              <td className="small text-capitalize">{r.shift}</td>
                              <td className="text-end fw-bold text-success">{formatNumber(r.frames)}</td>
                              <td className="text-end small">{formatNumber(r.totalStitchCount)}</td>
                              <td className="text-end small">{r.fabricUsed} / {r.threadUsed}</td>
                              <td className="text-end text-warning">{r.wastageQty}</td>
                              <td><span className="badge text-bg-success">{r.status}</span></td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="table-responsive border rounded">
                    <table className="table table-sm table-hover mb-0">
                      <thead className="table-light">
                        <tr>
                          <th>{t('common.date')}</th>
                          <th className="text-end">{t('modules.totalShifts')}</th>
                          <th className="text-end">{t('modules.totalFrames')}</th>
                          <th className="text-end">{t('modules.totalStitches')}</th>
                          <th className="text-end">{t('modules.wastageQty')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(prodData?.dailySummary || []).length === 0 ? (
                          <tr><td colSpan="5" className="text-center text-muted py-4">{t('common.noData')}</td></tr>
                        ) : (
                          prodData.dailySummary.map((d) => (
                            <tr key={d.date}>
                              <td className="fw-semibold">{formatDate(d.date)}</td>
                              <td className="text-end">{d.shifts}</td>
                              <td className="text-end fw-bold text-success">{formatNumber(d.frames)} {t('modules.frames')}</td>
                              <td className="text-end">{formatNumber(d.stitches)}</td>
                              <td className="text-end text-warning">{d.wastage}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button className="btn btn-sm btn-outline-secondary" onClick={() => setProdWorker(null)}>{t('common.close')}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
