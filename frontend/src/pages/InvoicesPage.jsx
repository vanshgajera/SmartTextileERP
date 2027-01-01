import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useLang } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { formatINR, formatDate } from '../utils/format';
import { downloadInvoicePDF, sendInvoiceOnWhatsApp, buildInvoiceWhatsAppMessage, getInvoicePdfBase64 } from '../utils/exportUtils';
import TaxInvoiceTemplate from '../components/TaxInvoiceTemplate';

const EMPTY_ITEM = { description: 'Embroidery Job Work', hsnSacCode: '998821', quantity: 100, unit: 'NOS', rate: 250, gstRate: 5 };
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function InvoicesPage() {
  const { t } = useLang();
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [modal, setModal] = useState(false);
  const [previewInv, setPreviewInv] = useState(null);

  // Month & Date filters (clean single-table format!)
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [yearFilter, setYearFilter] = useState(String(new Date().getFullYear()));
  const [dateFilter, setDateFilter] = useState('');
  const [customerFilter, setCustomerFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [form, setForm] = useState({
    documentType: 'tax_invoice',
    copyLabel: 'ORIGINAL FOR RECIPIENT',
    customer: '',
    order: '',
    invoiceDate: new Date().toISOString().slice(0, 10),
    challanNo: '',
    challanDate: '',
    eWayBillNo: '',
    transport: '',
    transportId: '',
    paidAmount: 0,
  });
  const [items, setItems] = useState([{ ...EMPTY_ITEM }]);

  const load = useCallback(async () => {
    const params = {};
    if (search.trim()) params.search = search.trim();
    if (dateFilter) params.date = dateFilter;
    else {
      if (monthFilter) params.month = monthFilter;
      if (yearFilter) params.year = yearFilter;
    }
    if (customerFilter) params.customer = customerFilter;
    if (statusFilter) params.status = statusFilter;

    const [i, c, o] = await Promise.all([api.get('/invoices', { params }), api.get('/customers'), api.get('/orders')]);
    setRows(i.data.data || []);
    setCustomers(c.data.data || []);
    setOrders(o.data.data || []);
  }, [search, dateFilter, monthFilter, yearFilter, customerFilter, statusFilter]);

  useEffect(() => { load(); }, [load]);

  const updateItem = (idx, key, val) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [key]: val } : it)));
  };

  const addItem = () => setItems((prev) => [...prev, { ...EMPTY_ITEM }]);
  const removeItem = (idx) => setItems((prev) => prev.filter((_, i) => i !== idx));

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        order: form.order || null,
        challanDate: form.challanDate || null,
        paidAmount: Number(form.paidAmount) || 0,
        items: items.map((it) => ({
          description: it.description,
          hsnSacCode: it.hsnSacCode,
          quantity: Number(it.quantity),
          unit: it.unit,
          rate: Number(it.rate),
          gstRate: Number(it.gstRate),
        })),
      };
      const { data } = await api.post('/invoices', payload);
      showToast(data.message || 'Invoice created!', 'success');
      setModal(false);
      setItems([{ ...EMPTY_ITEM }]);
      setPreviewInv(data.data); // immediately open formatted invoice preview!
      load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Error', 'danger');
    }
  };

  const handleCancel = async (inv) => {
    const reason = window.prompt(`Reason to cancel ${inv.invoiceNumber}?`);
    if (!reason) return;
    try {
      await api.post(`/invoices/${inv._id}/cancel`, { reason });
      showToast('Invoice cancelled & logged in audit history.', 'info');
      load();
    } catch (err) {
      showToast(err.response?.data?.message || 'Error', 'danger');
    }
  };

  const [sendingWaId, setSendingWaId] = useState('');

  const handleSendWhatsApp = async (inv, downloadPdfFirst = true) => {
    let targetPhone = inv.customer?.mobile || inv.customerSnapshot?.mobile || '';
    if (!targetPhone) {
      const entered = window.prompt(`Enter customer WhatsApp number (10 digits) for ${inv.invoiceNumber}:`);
      if (!entered) return;
      targetPhone = entered;
    }

    setSendingWaId(inv._id);
    try {
      // 1) Try automatic server-side Meta WhatsApp Cloud API (direct real PDF delivery!)
      const pdfBase64 = getInvoicePdfBase64(inv);
      const caption = buildInvoiceWhatsAppMessage(inv);
      const { data } = await api.post(`/invoices/${inv._id}/send-whatsapp`, {
        phone: targetPhone,
        pdfBase64,
        caption,
      });

      if (data.sent && data.mode === 'cloud_api') {
        showToast(`PDF Invoice sent directly on WhatsApp to +${data.to}!`, 'success');
        return;
      }

      // 2) If Cloud API is not configured yet in backend/.env, use Native PDF Share (mobile) or Auto-Download + WhatsApp Web (desktop)
      const res = await sendInvoiceOnWhatsApp(inv, { overridePhone: targetPhone, downloadPdfFirst });
      if (res.mode === 'native_pdf_share') {
        showToast('PDF Invoice shared via WhatsApp!', 'success');
      } else if (res.mode === 'download_and_web') {
        showToast('PDF downloaded & WhatsApp Web opened! Drag & drop the downloaded PDF to send.', 'info');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to send WhatsApp PDF.', 'danger');
    } finally {
      setSendingWaId('');
    }
  };

  const handleCopyMessage = async (inv) => {
    try {
      await navigator.clipboard.writeText(buildInvoiceWhatsAppMessage(inv));
      showToast('Invoice bill message copied!', 'success');
    } catch {
      showToast('Unable to copy message.', 'warning');
    }
  };

  const statusBadge = { paid: 'success', partial: 'warning', unpaid: 'danger', cancelled: 'secondary' };

  // Filtered totals (excluding cancelled)
  const activeRows = rows.filter((r) => r.status !== 'cancelled');
  const totals = activeRows.reduce(
    (acc, r) => ({
      sales: acc.sales + (r.grandTotal || 0),
      gst: acc.gst + (r.totalCgst || 0) + (r.totalSgst || 0) + (r.totalIgst || 0),
      pending: acc.pending + (r.remainingBalance || 0),
    }),
    { sales: 0, gst: 0, pending: 0 }
  );

  const selectMonth = (m) => {
    setDateFilter(''); // clear exact date when picking a month pill
    setMonthFilter(m);
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <h4 className="fw-bold mb-0">{t('menu.invoices')}</h4>
        <button className="btn btn-sm btn-erp-primary" onClick={() => setModal(true)}>
          <i className="bi bi-plus-lg me-1" /> {t('modules.createInvoice')}
        </button>
      </div>

      {/* Top Date / Year / Clickable Month Pill Bar */}
      <div className="erp-card p-3 mb-3">
        {/* Row 1: Clickable Months (All, 1 Jan .. 12 Dec) */}
        <div className="d-flex flex-wrap align-items-center gap-1 mb-3">
          <button
            type="button"
            className={`btn btn-sm rounded-pill px-3 ${!monthFilter && !dateFilter ? 'btn-erp-primary fw-semibold' : 'btn-outline-secondary'}`}
            onClick={() => selectMonth('')}
          >
            {t('common.all')}
          </button>
          {MONTHS_SHORT.map((label, idx) => {
            const val = String(idx + 1);
            const isActive = !dateFilter && monthFilter === val;
            return (
              <button
                key={label}
                type="button"
                className={`btn btn-sm rounded-pill px-2 ${isActive ? 'btn-erp-primary fw-semibold' : 'btn-outline-secondary'}`}
                onClick={() => selectMonth(val)}
              >
                {idx + 1} {label}
              </button>
            );
          })}
        </div>

        {/* Row 2: Search, Exact Date, Year, Customer, Status, Reset */}
        <div className="row g-2 align-items-center">
          <div className="col-md-3">
            <input className="form-control form-control-sm" placeholder={t('common.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="col-6 col-md-2">
            <input
              type="date"
              className="form-control form-control-sm"
              title="Filter exact date"
              value={dateFilter}
              onChange={(e) => { setDateFilter(e.target.value); if (e.target.value) setMonthFilter(''); }}
            />
          </div>
          <div className="col-6 col-md-2">
            <select className="form-select form-select-sm" value={yearFilter} onChange={(e) => { setDateFilter(''); setYearFilter(e.target.value); }}>
              <option value="">{t('common.all')} Years</option>
              {[2024, 2025, 2026, 2027].map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div className="col-6 col-md-2">
            <select className="form-select form-select-sm" value={customerFilter} onChange={(e) => setCustomerFilter(e.target.value)}>
              <option value="">{t('common.all')} Customers</option>
              {customers.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </div>
          <div className="col-6 col-md-2">
            <select className="form-select form-select-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">{t('common.all')} Status</option>
              <option value="paid">{t('common.paid')}</option>
              <option value="partial">{t('common.partial')}</option>
              <option value="unpaid">{t('common.unpaid')}</option>
              <option value="cancelled">{t('common.cancelled')}</option>
            </select>
          </div>
          <div className="col-md-1">
            <button
              className="btn btn-sm btn-outline-secondary w-100"
              onClick={() => { setSearch(''); setMonthFilter(''); setDateFilter(''); setYearFilter(''); setCustomerFilter(''); setStatusFilter(''); }}
              title={t('common.reset')}
            >
              <i className="bi bi-arrow-counterclockwise" />
            </button>
          </div>
        </div>
      </div>

      {/* Compact Filtered Summary Bar */}
      <div className="row g-2 mb-3">
        <div className="col-6 col-md-3"><div className="erp-stat-card py-2"><div className="erp-stat-label">Total Bills</div><div className="erp-stat-value text-primary">{rows.length}</div></div></div>
        <div className="col-6 col-md-3"><div className="erp-stat-card py-2"><div className="erp-stat-label">{t('dashboard.periodSales')}</div><div className="erp-stat-value text-success">{formatINR(totals.sales)}</div></div></div>
        <div className="col-6 col-md-3"><div className="erp-stat-card py-2"><div className="erp-stat-label">{t('dashboard.totalGst')}</div><div className="erp-stat-value text-warning">{formatINR(totals.gst)}</div></div></div>
        <div className="col-6 col-md-3"><div className="erp-stat-card py-2"><div className="erp-stat-label">{t('modules.pendingPayment')}</div><div className="erp-stat-value text-danger">{formatINR(totals.pending)}</div></div></div>
      </div>

      {/* Clean Single Table Format (Original Format!) */}
      <div className="erp-card p-3">
        <div className="table-responsive">
          <table className="table table-hover mb-0">
            <thead>
              <tr>
                <th>{t('modules.invoiceNumber')}</th>
                <th>{t('common.date')}</th>
                <th>{t('modules.customer')}</th>
                <th>Type</th>
                <th className="text-end">Taxable</th>
                <th className="text-end">CGST / SGST / IGST</th>
                <th className="text-end">{t('common.total')}</th>
                <th className="text-end">{t('modules.remaining')}</th>
                <th>{t('common.status')}</th>
                <th className="text-end">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan="10" className="text-center text-muted py-4">{t('common.noData')}</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r._id}>
                    <td className="fw-bold">{r.invoiceNumber}</td>
                    <td>{formatDate(r.invoiceDate)}</td>
                    <td>{r.customer?.name || r.customerSnapshot?.name}</td>
                    <td><span className="badge text-bg-light border text-body small">{r.documentType}</span></td>
                    <td className="text-end">{formatINR(r.taxableValue)}</td>
                    <td className="text-end small">
                      {r.isInterstate ? `IGST: ${formatINR(r.totalIgst)}` : `C:${r.totalCgst} S:${r.totalSgst}`}
                    </td>
                    <td className="text-end fw-semibold">{formatINR(r.grandTotal)}</td>
                    <td className="text-end text-danger">{formatINR(r.remainingBalance)}</td>
                    <td><span className={`badge text-bg-${statusBadge[r.status] || 'secondary'}`}>{r.status}</span></td>
                    <td className="text-end text-nowrap">
                      <button
                        className="btn btn-sm btn-outline-success me-1"
                        disabled={sendingWaId === r._id}
                        onClick={() => handleSendWhatsApp(r, true)}
                        title={t('modules.sendWhatsApp')}
                      >
                        <i className={`bi ${sendingWaId === r._id ? 'bi-hourglass-split' : 'bi-whatsapp'}`} />
                      </button>
                      <button className="btn btn-sm btn-outline-primary me-1" onClick={() => setPreviewInv(r)} title="Preview & Print">
                        <i className="bi bi-printer" />
                      </button>
                      <button className="btn btn-sm btn-outline-danger me-1" onClick={() => downloadInvoicePDF(r)} title={t('common.downloadPdf')}>
                        <i className="bi bi-file-earmark-pdf" />
                      </button>
                      {r.status !== 'cancelled' && (
                        <button className="btn btn-sm btn-outline-secondary" onClick={() => handleCancel(r)} title={t('common.cancel')}>
                          <i className="bi bi-x-circle" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Invoice Modal */}
      {modal && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
            <div className="modal-content">
              <form onSubmit={handleCreate}>
                <div className="modal-header">
                  <h5 className="modal-title fs-6 fw-bold">{t('modules.createInvoice')}</h5>
                  <button type="button" className="btn-close" onClick={() => setModal(false)} />
                </div>
                <div className="modal-body">
                  <div className="row g-2 mb-3">
                    <div className="col-md-3">
                      <label className="form-label small fw-semibold">Document Type</label>
                      <select className="form-select form-select-sm" value={form.documentType} onChange={(e) => setForm({ ...form, documentType: e.target.value })}>
                        <option value="tax_invoice">Tax Invoice</option>
                        <option value="credit_note">{t('modules.creditNote')}</option>
                        <option value="debit_note">{t('modules.debitNote')}</option>
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small fw-semibold">{t('modules.customer')} *</label>
                      <select className="form-select form-select-sm" required value={form.customer} onChange={(e) => setForm({ ...form, customer: e.target.value })}>
                        <option value="">Select...</option>
                        {customers.map((c) => <option key={c._id} value={c._id}>{c.name} ({c.state} - {c.stateCode})</option>)}
                      </select>
                    </div>
                    <div className="col-md-3">
                      <label className="form-label small fw-semibold">{t('modules.orderNumber')} (opt)</label>
                      <select
                        className="form-select form-select-sm"
                        value={form.order}
                        onChange={(e) => {
                          const o = orders.find((x) => x._id === e.target.value);
                          setForm({ ...form, order: e.target.value, customer: o?.customer?._id || form.customer });
                          if (o) {
                            setItems([{
                              description: `Embroidery Job Work - ${o.design?.designName || ''}`,
                              hsnSacCode: o.design?.hsnSacCode || '998821',
                              quantity: o.totalPieces || 1,
                              unit: 'NOS',
                              rate: o.ratePerPiece || 0,
                              gstRate: o.design?.defaultGstRate ?? 5,
                            }]);
                          }
                        }}
                      >
                        <option value="">None</option>
                        {orders.filter((x) => !x.isInvoiced).map((o) => <option key={o._id} value={o._id}>{o.orderNumber}</option>)}
                      </select>
                    </div>
                    <div className="col-md-2">
                      <label className="form-label small fw-semibold">Invoice Date</label>
                      <input type="date" className="form-control form-control-sm" value={form.invoiceDate} onChange={(e) => setForm({ ...form, invoiceDate: e.target.value })} />
                    </div>
                    <div className="col-md-2">
                      <label className="form-label small fw-semibold">Challan No</label>
                      <input className="form-control form-control-sm" placeholder="e.g. 33" value={form.challanNo} onChange={(e) => setForm({ ...form, challanNo: e.target.value })} />
                    </div>
                    <div className="col-md-2">
                      <label className="form-label small fw-semibold">Challan Date</label>
                      <input type="date" className="form-control form-control-sm" value={form.challanDate} onChange={(e) => setForm({ ...form, challanDate: e.target.value })} />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label small fw-semibold">E-Way Bill No.</label>
                      <input className="form-control form-control-sm" value={form.eWayBillNo} onChange={(e) => setForm({ ...form, eWayBillNo: e.target.value })} />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label small fw-semibold">Transport</label>
                      <input className="form-control form-control-sm" placeholder="e.g. Silver Roadlines" value={form.transport} onChange={(e) => setForm({ ...form, transport: e.target.value })} />
                    </div>
                    <div className="col-md-2">
                      <label className="form-label small fw-semibold">Transport ID</label>
                      <input className="form-control form-control-sm text-uppercase" value={form.transportId} onChange={(e) => setForm({ ...form, transportId: e.target.value.toUpperCase() })} />
                    </div>
                  </div>

                  {/* Multi-item Table */}
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <strong className="small">Invoice Items (Product / Service)</strong>
                    <button type="button" className="btn btn-sm btn-outline-primary" onClick={addItem}>
                      <i className="bi bi-plus-circle me-1" /> Add Item Row
                    </button>
                  </div>
                  <div className="table-responsive border rounded mb-3">
                    <table className="table table-sm mb-0">
                      <thead className="table-light">
                        <tr>
                          <th>Description</th>
                          <th style={{ width: 105 }}>HSN/SAC</th>
                          <th style={{ width: 85 }}>Qty</th>
                          <th style={{ width: 80 }}>Unit</th>
                          <th style={{ width: 105 }}>Rate (₹)</th>
                          <th style={{ width: 90 }}>GST %</th>
                          <th style={{ width: 45 }} />
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((it, idx) => (
                          <tr key={idx}>
                            <td><input className="form-control form-control-sm" required value={it.description} onChange={(e) => updateItem(idx, 'description', e.target.value)} /></td>
                            <td><input className="form-control form-control-sm" required value={it.hsnSacCode} onChange={(e) => updateItem(idx, 'hsnSacCode', e.target.value)} /></td>
                            <td><input type="number" className="form-control form-control-sm" required min="0.01" step="0.01" value={it.quantity} onChange={(e) => updateItem(idx, 'quantity', e.target.value)} /></td>
                            <td><select className="form-select form-select-sm" value={it.unit} onChange={(e) => updateItem(idx, 'unit', e.target.value)}><option value="NOS">NOS</option><option value="PCS">PCS</option><option value="MTR">MTR</option><option value="KG">KG</option></select></td>
                            <td><input type="number" className="form-control form-control-sm" required min="0" step="0.01" value={it.rate} onChange={(e) => updateItem(idx, 'rate', e.target.value)} /></td>
                            <td><select className="form-select form-select-sm" value={it.gstRate} onChange={(e) => updateItem(idx, 'gstRate', Number(e.target.value))}><option value={0}>0%</option><option value={5}>5%</option><option value={12}>12%</option><option value={18}>18%</option><option value={28}>28%</option></select></td>
                            <td className="text-center">
                              {items.length > 1 && (
                                <button type="button" className="btn btn-sm btn-link text-danger p-0" onClick={() => removeItem(idx)}>
                                  <i className="bi bi-trash" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="row g-2">
                    <div className="col-md-3">
                      <label className="form-label small fw-semibold">Paid Amount (₹)</label>
                      <input type="number" className="form-control form-control-sm" min="0" value={form.paidAmount} onChange={(e) => setForm({ ...form, paidAmount: e.target.value })} />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label small fw-semibold">Copy Label</label>
                      <select className="form-select form-select-sm" value={form.copyLabel} onChange={(e) => setForm({ ...form, copyLabel: e.target.value })}>
                        <option value="ORIGINAL FOR RECIPIENT">ORIGINAL FOR RECIPIENT</option>
                        <option value="DUPLICATE FOR TRANSPORTER">DUPLICATE FOR TRANSPORTER</option>
                        <option value="TRIPLICATE FOR SUPPLIER">TRIPLICATE FOR SUPPLIER</option>
                      </select>
                    </div>
                  </div>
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

      {/* Printable Preview Modal */}
      {previewInv && (
        <div className="modal show d-block invoice-preview-modal" style={{ background: 'rgba(0,0,0,0.65)', overflowY: 'auto' }}>
          <div className="modal-dialog modal-xl my-3">
            <div className="modal-content">
              <div className="modal-header no-print">
                <h5 className="modal-title fs-6 fw-bold">Invoice Preview — {previewInv.invoiceNumber}</h5>
                <div className="d-flex flex-wrap gap-2">
                  <button
                    className="btn btn-sm btn-success"
                    disabled={sendingWaId === previewInv._id}
                    onClick={() => handleSendWhatsApp(previewInv, true)}
                  >
                    <i className={`bi ${sendingWaId === previewInv._id ? 'bi-hourglass-split' : 'bi-whatsapp'} me-1`} /> {t('modules.sendWhatsApp')} (PDF)
                  </button>
                  <button className="btn btn-sm btn-outline-secondary" onClick={() => handleCopyMessage(previewInv)} title="Copy Text">
                    <i className="bi bi-clipboard me-1" /> Copy
                  </button>
                  <button className="btn btn-sm btn-primary" onClick={() => window.print()}>
                    <i className="bi bi-printer me-1" /> {t('common.print')}
                  </button>
                  <button className="btn btn-sm btn-danger" onClick={() => downloadInvoicePDF(previewInv)}>
                    <i className="bi bi-file-earmark-pdf me-1" /> {t('common.downloadPdf')}
                  </button>
                  <button type="button" className="btn-close ms-2" onClick={() => setPreviewInv(null)} />
                </div>
              </div>
              <div className="modal-body bg-secondary bg-opacity-10 p-3">
                <TaxInvoiceTemplate inv={previewInv} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
