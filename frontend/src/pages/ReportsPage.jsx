import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useLang } from '../context/LanguageContext';
import { formatINR } from '../utils/format';
import { exportToExcel, exportTableToPDF } from '../utils/exportUtils';

const TABS = [
  { id: 'gst', label: 'GST Summary' },
  { id: 'pnl', label: 'Profit & Loss' },
  { id: 'customers', label: 'Customer Sales' },
  { id: 'suppliers', label: 'Supplier Purchase' },
  { id: 'workers', label: 'Worker Production' },
  { id: 'machines', label: 'Machine Production' },
];

export default function ReportsPage() {
  const { t } = useLang();
  const [year, setYear] = useState(new Date().getFullYear());
  const [tab, setTab] = useState('gst');
  const [data, setData] = useState(null);

  const load = useCallback(async () => {
    const res = await api.get('/reports/overview', { params: { year } });
    setData(res.data);
  }, [year]);

  useEffect(() => { load(); }, [load]);

  const getActiveExportData = () => {
    if (!data) return { columns: [], rows: [], objRows: [] };
    if (tab === 'gst') {
      const list = data.gstSummary || [];
      return {
        columns: ['Month', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total Sales'],
        rows: list.map((r) => [r._id, r.taxable, r.cgst, r.sgst, r.igst, r.totalSales]),
        objRows: list,
      };
    }
    if (tab === 'pnl') {
      const list = data.monthlyPnL || [];
      return {
        columns: ['Month', 'Taxable Sales', 'GST', 'Expenses', 'Net Profit'],
        rows: list.map((r) => [r.month, r.taxableSales, r.gst, r.expenses, r.netProfit]),
        objRows: list,
      };
    }
    if (tab === 'customers') {
      const list = data.customerSales || [];
      return {
        columns: ['Customer', 'GSTIN', 'Invoices', 'Taxable', 'Total Sales', 'Pending'],
        rows: list.map((r) => [r.customerName, r.gstin || '-', r.invoiceCount, r.taxableValue, r.totalSales, r.pending]),
        objRows: list,
      };
    }
    if (tab === 'suppliers') {
      const list = data.supplierPurchases || [];
      return {
        columns: ['Supplier', 'Purchases', 'Taxable', 'Total Purchase', 'Pending'],
        rows: list.map((r) => [r.supplierName, r.purchaseCount, r.taxableValue, r.totalPurchase, r.pending]),
        objRows: list,
      };
    }
    if (tab === 'workers') {
      const list = data.workerProduction || [];
      return {
        columns: ['Worker', 'Good Pieces', 'Rejected', 'Wastage'],
        rows: list.map((r) => [r.workerName, r.pieces, r.rejected, r.wastage]),
        objRows: list,
      };
    }
    const list = data.machineProduction || [];
    return {
      columns: ['Machine #', 'Machine Name', 'Good Pieces', 'Total Stitches'],
      rows: list.map((r) => [r.machineNumber, r.machineName, r.pieces, r.stitches]),
      objRows: list,
    };
  };

  const handleExcel = () => {
    const { objRows } = getActiveExportData();
    exportToExcel(objRows, tab, `SmartTextile-${tab}-${year}.xlsx`);
  };

  const handlePDF = () => {
    const { columns, rows } = getActiveExportData();
    exportTableToPDF({
      title: `Smart Textile ERP — ${tab.toUpperCase()} Report (${year})`,
      columns,
      rows,
      filename: `SmartTextile-${tab}-${year}.pdf`,
    });
  };

  const active = getActiveExportData();

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <h4 className="fw-bold mb-0">{t('menu.reports')}</h4>
        <div className="d-flex gap-2">
          <select className="form-select form-select-sm" style={{ width: 95 }} value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {[2024, 2025, 2026, 2027].map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <button className="btn btn-sm btn-success" onClick={handleExcel}><i className="bi bi-file-earmark-excel me-1" />{t('common.exportExcel')}</button>
          <button className="btn btn-sm btn-danger" onClick={handlePDF}><i className="bi bi-file-earmark-pdf me-1" />{t('common.exportPdf')}</button>
        </div>
      </div>

      <ul className="nav nav-pills mb-3 gap-1 flex-wrap">
        {TABS.map((tb) => (
          <li className="nav-item" key={tb.id}>
            <button className={`nav-link btn-sm py-1 px-3 ${tab === tb.id ? 'active bg-primary' : 'text-body'}`} onClick={() => setTab(tb.id)}>{tb.label}</button>
          </li>
        ))}
      </ul>

      <div className="erp-card p-3">
        <div className="table-responsive">
          <table className="table table-hover mb-0">
            <thead>
              <tr>{active.columns.map((c) => <th key={c}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {active.rows.length === 0 ? <tr><td colSpan={active.columns.length || 1} className="text-center text-muted py-4">{t('common.noData')}</td></tr>
                : active.rows.map((r, i) => (
                  <tr key={i}>{r.map((val, j) => <td key={j}>{typeof val === 'number' && val > 100 ? formatINR(val) : val}</td>)}</tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
