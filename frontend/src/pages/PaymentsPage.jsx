import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useLang } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { formatINR, formatDate } from '../utils/format';

export default function PaymentsPage() {
  const { t } = useLang();
  const { showToast } = useToast();
  const { confirmDelete } = useConfirm();
  const [rows, setRows] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ partyType: 'customer', paymentCategory: 'invoice_payment', customer: '', supplier: '', worker: '', invoice: '', amount: 0, paymentMode: 'upi', referenceNumber: '', paymentDate: new Date().toISOString().slice(0, 10) });

  const load = useCallback(async () => {
    const [p, c, s, w, i] = await Promise.all([api.get('/payments'), api.get('/customers'), api.get('/suppliers'), api.get('/workers'), api.get('/invoices')]);
    setRows(p.data.data || []);
    setCustomers(c.data.data || []);
    setSuppliers(s.data.data || []);
    setWorkers(w.data.data || []);
    setInvoices((i.data.data || []).filter((inv) => inv.status !== 'paid' && inv.status !== 'cancelled'));
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await api.post('/payments', form);
      showToast('Payment recorded!', 'success');
      setModal(false);
      load();
    } catch (err) { showToast(err.response?.data?.message || 'Error', 'danger'); }
  };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="fw-bold mb-0">{t('menu.payments')}</h4>
        <button className="btn btn-sm btn-erp-primary" onClick={() => setModal(true)}>
          <i className="bi bi-plus-lg me-1" /> {t('modules.recordPayment')}
        </button>
      </div>
      <div className="erp-card p-3">
        <div className="table-responsive">
          <table className="table table-hover mb-0">
            <thead>
              <tr><th>Payment #</th><th>{t('common.date')}</th><th>Party</th><th>{t('modules.paymentMode')}</th><th>Ref #</th><th className="text-end">{t('common.amount')}</th><th className="text-end">{t('common.actions')}</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id}>
                  <td className="fw-bold">{r.paymentNumber}</td>
                  <td>{formatDate(r.paymentDate)}</td>
                  <td>{r.customer?.name || r.supplier?.name || r.worker?.name || '-'} <span className="badge text-bg-light border text-body small ms-1">{r.partyType}</span></td>
                  <td className="small text-uppercase">{r.paymentMode}</td>
                  <td className="small">{r.referenceNumber || '-'}</td>
                  <td className={`text-end fw-bold ${r.direction === 'in' ? 'text-success' : 'text-danger'}`}>
                    {r.direction === 'in' ? '+' : '-'}{formatINR(r.amount)}
                  </td>
                  <td className="text-end"><button className="btn btn-sm btn-outline-danger" onClick={async () => { if (await confirmDelete({ itemName: r.paymentNumber })) { await api.delete(`/payments/${r._id}`); load(); } }}><i className="bi bi-trash" /></button></td>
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
                <div className="modal-header"><h5 className="modal-title fs-6 fw-bold">{t('modules.recordPayment')}</h5><button type="button" className="btn-close" onClick={() => setModal(false)} /></div>
                <div className="modal-body row g-3">
                  <div className="col-6"><label className="form-label small fw-semibold">Party Type</label><select className="form-select" value={form.partyType} onChange={(e) => setForm({ ...form, partyType: e.target.value, paymentCategory: e.target.value === 'customer' ? 'invoice_payment' : e.target.value === 'supplier' ? 'purchase_payment' : 'salary' })}><option value="customer">Customer (In)</option><option value="supplier">Supplier (Out)</option><option value="worker">Worker (Out)</option></select></div>
                  <div className="col-6"><label className="form-label small fw-semibold">{t('modules.paymentMode')}</label><select className="form-select" value={form.paymentMode} onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}><option value="cash">Cash</option><option value="upi">UPI</option><option value="bank_transfer">Bank Transfer</option><option value="cheque">Cheque</option></select></div>
                  {form.partyType === 'customer' && (
                    <>
                      <div className="col-6"><label className="form-label small fw-semibold">{t('modules.customer')}</label><select className="form-select" required value={form.customer} onChange={(e) => setForm({ ...form, customer: e.target.value })}><option value="">Select...</option>{customers.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></div>
                      <div className="col-6"><label className="form-label small fw-semibold">Invoice (opt)</label><select className="form-select" value={form.invoice} onChange={(e) => setForm({ ...form, invoice: e.target.value })}><option value="">None</option>{invoices.map((i) => <option key={i._id} value={i._id}>{i.invoiceNumber} (Bal: ₹{i.remainingBalance})</option>)}</select></div>
                    </>
                  )}
                  {form.partyType === 'supplier' && (
                    <div className="col-12"><label className="form-label small fw-semibold">{t('modules.supplier')}</label><select className="form-select" required value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })}><option value="">Select...</option>{suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}</select></div>
                  )}
                  {form.partyType === 'worker' && (
                    <>
                      <div className="col-6"><label className="form-label small fw-semibold">Worker</label><select className="form-select" required value={form.worker} onChange={(e) => setForm({ ...form, worker: e.target.value })}><option value="">Select...</option>{workers.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}</select></div>
                      <div className="col-6"><label className="form-label small fw-semibold">Type</label><select className="form-select" value={form.paymentCategory} onChange={(e) => setForm({ ...form, paymentCategory: e.target.value })}><option value="salary">Salary</option><option value="worker_advance">Advance</option></select></div>
                    </>
                  )}
                  <div className="col-6"><label className="form-label small fw-semibold">{t('common.amount')} (₹) *</label><input type="number" className="form-control" required min="1" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} /></div>
                  <div className="col-6"><label className="form-label small fw-semibold">{t('common.date')}</label><input type="date" className="form-control" value={form.paymentDate} onChange={(e) => setForm({ ...form, paymentDate: e.target.value })} /></div>
                  <div className="col-12"><label className="form-label small fw-semibold">UTR / Ref #</label><input className="form-control" value={form.referenceNumber} onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })} /></div>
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
