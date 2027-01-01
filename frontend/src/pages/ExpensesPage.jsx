import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useLang } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { formatINR, formatDate } from '../utils/format';

export default function ExpensesPage() {
  const { t } = useLang();
  const { showToast } = useToast();
  const { confirmDelete } = useConfirm();
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({});
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ category: 'electricity', title: '', amount: 0, expenseDate: new Date().toISOString().slice(0, 10), paymentMode: 'bank_transfer' });

  const load = useCallback(async () => {
    const { data } = await api.get('/expenses');
    setRows(data.data || []);
    setSummary(data.summary || {});
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await api.post('/expenses', form);
      showToast('Expense added!', 'success');
      setModal(false);
      setForm({ category: 'electricity', title: '', amount: 0, expenseDate: new Date().toISOString().slice(0, 10), paymentMode: 'bank_transfer' });
      load();
    } catch (err) { showToast(err.response?.data?.message || 'Error', 'danger'); }
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="fw-bold mb-0">{t('menu.expenses')}</h4>
        <button className="btn btn-sm btn-erp-primary" onClick={() => setModal(true)}>
          <i className="bi bi-plus-lg me-1" /> {t('modules.addExpense')}
        </button>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-md-4"><div className="erp-stat-card"><div className="erp-stat-label">{t('common.daily')}</div><div className="erp-stat-value text-danger">{formatINR(summary.dailyTotal)}</div></div></div>
        <div className="col-md-4"><div className="erp-stat-card"><div className="erp-stat-label">{t('common.monthly')}</div><div className="erp-stat-value text-danger">{formatINR(summary.monthlyTotal)}</div></div></div>
        <div className="col-md-4"><div className="erp-stat-card"><div className="erp-stat-label">{t('common.yearly')}</div><div className="erp-stat-value text-danger">{formatINR(summary.yearlyTotal)}</div></div></div>
      </div>

      <div className="erp-card p-3">
        <div className="table-responsive">
          <table className="table table-hover mb-0">
            <thead>
              <tr><th>{t('common.date')}</th><th>Title</th><th>{t('common.category')}</th><th>{t('modules.paymentMode')}</th><th className="text-end">{t('common.amount')}</th><th className="text-end">{t('common.actions')}</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id}>
                  <td>{formatDate(r.expenseDate)}</td>
                  <td className="fw-semibold">{r.title}</td>
                  <td><span className="badge text-bg-light border text-body">{r.category}</span></td>
                  <td className="small text-uppercase">{r.paymentMode}</td>
                  <td className="text-end fw-bold">{formatINR(r.amount)}</td>
                  <td className="text-end"><button className="btn btn-sm btn-outline-danger" onClick={async () => { if (await confirmDelete({ itemName: r.title })) { await api.delete(`/expenses/${r._id}`); load(); } }}><i className="bi bi-trash" /></button></td>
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
                <div className="modal-header"><h5 className="modal-title fs-6 fw-bold">{t('modules.addExpense')}</h5><button type="button" className="btn-close" onClick={() => setModal(false)} /></div>
                <div className="modal-body row g-3">
                  <div className="col-12"><label className="form-label small fw-semibold">Title *</label><input className="form-control" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
                  <div className="col-6"><label className="form-label small fw-semibold">{t('common.category')}</label><select className="form-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option value="electricity">Electricity</option><option value="worker_salary">Worker Salary</option><option value="machine_repair">Machine Repair</option><option value="rent">Rent</option><option value="transport">Transport</option><option value="thread_purchase">Thread Purchase</option><option value="fabric_purchase">Fabric Purchase</option><option value="other">Other</option></select></div>
                  <div className="col-6"><label className="form-label small fw-semibold">{t('common.amount')} (₹) *</label><input type="number" className="form-control" required min="1" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} /></div>
                  <div className="col-6"><label className="form-label small fw-semibold">{t('common.date')}</label><input type="date" className="form-control" value={form.expenseDate} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} /></div>
                  <div className="col-6"><label className="form-label small fw-semibold">{t('modules.paymentMode')}</label><select className="form-select" value={form.paymentMode} onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}><option value="cash">Cash</option><option value="upi">UPI</option><option value="bank_transfer">Bank Transfer</option><option value="cheque">Cheque</option></select></div>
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
