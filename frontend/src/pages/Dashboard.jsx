import React, { useState, useEffect, useCallback } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { formatINR, formatNumber, formatDate, ORDER_STATUS_BADGE } from '../utils/format';
import { useTheme } from '../context/ThemeContext';
import { useLang } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Tooltip, Legend, Filler);

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function Dashboard() {
  const { theme } = useTheme();
  const { t } = useLang();
  const { canAccess } = useAuth();
  const navigate = useNavigate();
  const now = new Date();

  const [mode, setMode] = useState('monthly');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [startDate, setStartDate] = useState(new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(now.toISOString().slice(0, 10));

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { mode, year, month };
      if (mode === 'custom') {
        params.startDate = startDate;
        params.endDate = endDate;
      }
      const res = await api.get('/dashboard/summary', { params });
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard summary.');
    } finally {
      setLoading(false);
    }
  }, [mode, year, month, startDate, endDate]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const cards = data?.cards || {};
  const charts = data?.charts || { labels: [], sales: [], gst: [], production: [], expenses: [], wastage: [], orderStatus: [] };
  const textColor = theme === 'dark' ? '#cbd5e1' : '#334155';
  const gridColor = theme === 'dark' ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)';

  // All 15 requested summary cards backed 100% by real MongoDB aggregations
  const summaryCards = [
    { label: t('dashboard.totalCustomers'), value: formatNumber(cards.totalCustomers), sub: '', icon: 'bi-people-fill', color: '#4f46e5', bg: 'rgba(79,70,229,0.12)', to: '/customers', perm: 'customers' },
    { label: t('dashboard.totalSuppliers'), value: formatNumber(cards.totalSuppliers), sub: '', icon: 'bi-truck', color: '#0284c7', bg: 'rgba(2,132,199,0.12)', to: '/suppliers', perm: 'suppliers' },
    { label: t('dashboard.totalWorkers'), value: formatNumber(cards.totalWorkers), sub: '', icon: 'bi-person-badge-fill', color: '#0d9488', bg: 'rgba(13,148,136,0.12)', to: '/workers', perm: 'workers' },
    { label: t('dashboard.totalMachines'), value: formatNumber(cards.totalMachines), sub: '', icon: 'bi-cpu-fill', color: '#7c3aed', bg: 'rgba(124,58,237,0.12)', to: '/machines', perm: 'machines' },
    { label: t('dashboard.totalOrders'), value: formatNumber(cards.totalOrders), sub: '', icon: 'bi-bag-fill', color: '#2563eb', bg: 'rgba(37,99,235,0.12)', to: '/orders', perm: 'orders' },
    { label: t('dashboard.completedOrders'), value: formatNumber(cards.completedOrders), sub: '', icon: 'bi-check-circle-fill', color: '#16a34a', bg: 'rgba(22,163,74,0.12)', to: '/orders?status=Completed', perm: 'orders' },
    { label: t('dashboard.pendingOrders'), value: formatNumber(cards.pendingOrders), sub: '', icon: 'bi-hourglass-split', color: '#d97706', bg: 'rgba(217,119,6,0.12)', to: '/orders?status=Pending', perm: 'orders' },
    { label: t('dashboard.totalFabricStock'), value: `${formatNumber(cards.totalFabricStock)} m`, sub: formatINR(cards.totalFabricValue), icon: 'bi-layers-fill', color: '#0891b2', bg: 'rgba(8,145,178,0.12)', to: '/fabrics', perm: 'fabrics' },
    { label: t('dashboard.totalThreadStock'), value: `${formatNumber(cards.totalThreadStock)}`, sub: formatINR(cards.totalThreadValue), icon: 'bi-disc-fill', color: '#be185d', bg: 'rgba(190,24,93,0.12)', to: '/threads', perm: 'threads' },
    { label: t('dashboard.periodProduction'), value: `${formatNumber(cards.monthlyProduction)} pcs`, sub: `${formatNumber(cards.totalStitches)} stitches`, icon: 'bi-gear-wide-connected', color: '#4338ca', bg: 'rgba(67,56,202,0.12)', to: '/production', perm: 'production' },
    { label: t('dashboard.periodSales'), value: formatINR(cards.monthlySales), sub: formatINR(cards.taxableSales), icon: 'bi-graph-up-arrow', color: '#15803d', bg: 'rgba(21,128,61,0.12)', to: '/invoices', perm: 'invoices' },
    { label: t('dashboard.operatingExpenses'), value: formatINR(cards.monthlyExpenses), sub: formatINR(cards.costOfMaterials), icon: 'bi-wallet2', color: '#dc2626', bg: 'rgba(220,38,38,0.12)', to: '/expenses', perm: 'expenses' },
    { label: t('dashboard.totalGst'), value: formatINR(cards.totalGst), sub: `C:${formatNumber(cards.totalCgst)} S:${formatNumber(cards.totalSgst)} I:${formatNumber(cards.totalIgst)}`, icon: 'bi-receipt-cutoff', color: '#ca8a04', bg: 'rgba(202,138,4,0.12)', to: '/invoices', perm: 'invoices' },
    {
      label: t('dashboard.profitAndLoss'),
      value: formatINR(cards.profitAndLoss),
      sub: '',
      icon: cards.profitAndLoss >= 0 ? 'bi-trophy-fill' : 'bi-graph-down-arrow',
      color: cards.profitAndLoss >= 0 ? '#059669' : '#e11d48',
      bg: cards.profitAndLoss >= 0 ? 'rgba(5,150,105,0.12)' : 'rgba(225,29,72,0.12)',
      to: '/reports',
      perm: 'reports',
    },
    { label: t('dashboard.totalWastage'), value: `${formatNumber(cards.totalWastage)}`, sub: '', icon: 'bi-exclamation-diamond-fill', color: '#ea580c', bg: 'rgba(234,88,12,0.12)', to: '/consumption', perm: 'consumption' },
  ];

  const salesExpenseData = {
    labels: charts.labels,
    datasets: [
      { label: 'Sales (₹)', data: charts.sales, backgroundColor: 'rgba(55, 48, 163, 0.85)', borderRadius: 6 },
      { label: 'GST (₹)', data: charts.gst, backgroundColor: 'rgba(212, 160, 55, 0.85)', borderRadius: 6 },
      { label: 'Expenses (₹)', data: charts.expenses, backgroundColor: 'rgba(220, 38, 38, 0.72)', borderRadius: 6 },
    ],
  };

  const productionData = {
    labels: charts.labels,
    datasets: [
      {
        label: 'Good Pieces Produced',
        data: charts.production,
        borderColor: '#0d9488',
        backgroundColor: 'rgba(13, 148, 136, 0.14)',
        fill: true,
        tension: 0.35,
        pointRadius: 4,
      },
      {
        label: 'Wastage',
        data: charts.wastage,
        borderColor: '#ea580c',
        backgroundColor: 'rgba(234, 88, 12, 0.1)',
        tension: 0.35,
        pointRadius: 3,
      },
    ],
  };

  const statusColorMap = {
    Pending: '#f59e0b',
    Processing: '#3b82f6',
    Completed: '#10b981',
    Delivered: '#06b6d4',
    Cancelled: '#ef4444',
  };

  const orderDoughnutData = {
    labels: charts.orderStatus.map((o) => o.status),
    datasets: [
      {
        data: charts.orderStatus.map((o) => o.count),
        backgroundColor: charts.orderStatus.map((o) => statusColorMap[o.status] || '#64748b'),
        borderWidth: 0,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { labels: { color: textColor, boxWidth: 12, font: { size: 11 } } } },
    scales: {
      x: { ticks: { color: textColor, font: { size: 11 } }, grid: { color: gridColor } },
      y: { ticks: { color: textColor, font: { size: 11 } }, grid: { color: gridColor } },
    },
  };

  return (
    <div>
      {/* Header & Period Filters */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
        <div>
          <h4 className="fw-bold mb-0">{t('dashboard.title')}</h4>
          <small className="text-muted">
            {t('dashboard.liveMetricsFor')} <strong>{data?.period?.label || ''}</strong>
          </small>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          <div className="btn-group btn-group-sm">
            {['monthly', 'yearly', 'custom'].map((m) => (
              <button
                key={m}
                type="button"
                className={`btn ${mode === m ? 'btn-erp-primary' : 'btn-outline-secondary'}`}
                onClick={() => setMode(m)}
              >
                {t(`common.${m}`)}
              </button>
            ))}
          </div>

          {mode === 'monthly' && (
            <>
              <select className="form-select form-select-sm" style={{ width: 125 }} value={month} onChange={(e) => setMonth(Number(e.target.value))}>
                {MONTHS.map((name, idx) => (
                  <option key={name} value={idx + 1}>{name}</option>
                ))}
              </select>
              <select className="form-select form-select-sm" style={{ width: 90 }} value={year} onChange={(e) => setYear(Number(e.target.value))}>
                {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </>
          )}

          {mode === 'yearly' && (
            <select className="form-select form-select-sm" style={{ width: 95 }} value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {[now.getFullYear() - 2, now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          )}

          {mode === 'custom' && (
            <>
              <input type="date" className="form-control form-control-sm" style={{ width: 140 }} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              <span className="small text-muted">to</span>
              <input type="date" className="form-control form-control-sm" style={{ width: 140 }} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </>
          )}

          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={fetchDashboard} title="Refresh">
            <i className={`bi bi-arrow-clockwise ${loading ? 'spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      {/* 15 Summary Cards Grid */}
      {loading && !data ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" />
          <div className="small text-muted mt-2">Aggregating real-time factory data...</div>
        </div>
      ) : (
        <>
          <div className="row g-3 mb-4">
            {summaryCards.map((c) => {
              const allowed = canAccess(c.perm);
              return (
                <div key={c.label} className="col-6 col-md-4 col-xl-3">
                  <div
                    role={allowed ? 'button' : undefined}
                    tabIndex={allowed ? 0 : undefined}
                    onClick={() => allowed && navigate(c.to)}
                    onKeyDown={(e) => { if (allowed && (e.key === 'Enter' || e.key === ' ')) navigate(c.to); }}
                    style={{ cursor: allowed ? 'pointer' : 'default' }}
                    className={`erp-stat-card d-flex align-items-start justify-content-between gap-2 ${allowed ? 'erp-stat-clickable' : ''}`}
                    title={allowed ? `Open ${c.label}` : undefined}
                  >
                    <div className="min-w-0">
                      <div className="erp-stat-label text-truncate">{c.label}</div>
                      <div className="erp-stat-value text-truncate">{c.value}</div>
                      <div className="erp-stat-sub text-truncate">
                        {c.sub}
                        {allowed && <i className="bi bi-arrow-right-short ms-1 text-primary opacity-75" />}
                      </div>
                    </div>
                    <div className="erp-stat-icon" style={{ backgroundColor: c.bg, color: c.color }}>
                      <i className={`bi ${c.icon}`} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Charts Row */}
          <div className="row g-3 mb-4">
            <div className="col-lg-8">
              <div className="erp-card p-3 h-100">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h6 className="fw-bold mb-0">{t('dashboard.salesGstExpChart')} ({data?.period?.chartYear})</h6>
                  <span className="badge text-bg-light small">Monthly Trend</span>
                </div>
                <div style={{ height: 290 }}>
                  <Bar data={salesExpenseData} options={chartOptions} />
                </div>
              </div>
            </div>
            <div className="col-lg-4">
              <div className="erp-card p-3 h-100">
                <h6 className="fw-bold mb-3">{t('dashboard.orderStatusChart')}</h6>
                <div style={{ height: 240 }} className="d-flex align-items-center justify-content-center">
                  {charts.orderStatus.length > 0 ? (
                    <Doughnut
                      data={orderDoughnutData}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        cutout: '62%',
                        plugins: { legend: { position: 'bottom', labels: { color: textColor, boxWidth: 11 } } },
                      }}
                    />
                  ) : (
                    <span className="text-muted small">No orders recorded yet.</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="row g-3 mb-4">
            <div className="col-lg-7">
              <div className="erp-card p-3 h-100">
                <h6 className="fw-bold mb-3">{t('dashboard.prodWastageChart')} ({data?.period?.chartYear})</h6>
                <div style={{ height: 250 }}>
                  <Line data={productionData} options={chartOptions} />
                </div>
              </div>
            </div>
            <div className="col-lg-5">
              <div className="erp-card p-3 h-100">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h6 className="fw-bold mb-0">{t('dashboard.lowStockAlerts')}</h6>
                  <span className="badge text-bg-warning">{data?.alerts?.lowStockCount || 0}</span>
                </div>
                {(data?.alerts?.lowStockItems || []).length === 0 ? (
                  <div className="text-muted small py-4 text-center">{t('dashboard.allMaterialsHealthy')}</div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-sm mb-0">
                      <thead>
                        <tr>
                          <th>Material</th>
                          <th className="text-end">Available</th>
                          <th className="text-end">Min</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.alerts.lowStockItems.map((m) => (
                          <tr
                            key={m._id}
                            style={{ cursor: 'pointer' }}
                            onClick={() => navigate(m.category === 'fabric' ? '/fabrics' : '/threads')}
                          >
                            <td>
                              <div className="fw-semibold small">{m.name}</div>
                              <div className="text-muted" style={{ fontSize: '0.72rem' }}>{m.category}</div>
                            </td>
                            <td className="text-end text-danger fw-semibold">{m.availableStock} {m.unit}</td>
                            <td className="text-end text-muted">{m.minimumStockAlert} {m.unit}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Recent Orders Table */}
          <div className="erp-card p-3">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h6 className="fw-bold mb-0">{t('dashboard.recentOrders')}</h6>
              <Link to="/orders" className="btn btn-sm btn-outline-secondary">{t('dashboard.viewAll')}</Link>
            </div>
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Customer</th>
                    <th>Design</th>
                    <th>Delivery Date</th>
                    <th className="text-end">Pieces</th>
                    <th className="text-end">Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.recentOrders || []).length === 0 ? (
                    <tr><td colSpan="7" className="text-center text-muted py-4">No orders found in MongoDB.</td></tr>
                  ) : (
                    data.recentOrders.map((o) => (
                      <tr key={o._id} style={{ cursor: 'pointer' }} onClick={() => navigate('/orders')}>
                        <td className="fw-semibold">{o.orderNumber}</td>
                        <td>{o.customer?.name || '-'}</td>
                        <td>
                          {o.design?.designName || '-'}{' '}
                          <span className="text-muted small">({o.design?.designCode})</span>
                        </td>
                        <td>{formatDate(o.deliveryDate)}</td>
                        <td className="text-end">{formatNumber(o.totalPieces)}</td>
                        <td className="text-end fw-semibold">{formatINR(o.totalAmount)}</td>
                        <td>
                          <span className={`badge text-bg-${ORDER_STATUS_BADGE[o.status] || 'secondary'}`}>
                            {o.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
