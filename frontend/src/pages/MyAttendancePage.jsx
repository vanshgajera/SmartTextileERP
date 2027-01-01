import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useLang } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { formatDate, formatNumber } from '../utils/format';

const currentMonthStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const STATUS_META = {
  present: { badge: 'success', icon: 'bi-check-circle-fill', label: { en: 'Present', hi: 'उपस्थित (P)', gu: 'હાજર (P)' } },
  half_day: { badge: 'warning', icon: 'bi-clock-history', label: { en: 'Half Day', hi: 'आधा दिन (H)', gu: 'અડધો દિવસ (H)' } },
  absent: { badge: 'danger', icon: 'bi-x-circle-fill', label: { en: 'Absent', hi: 'अनुपस्थित (A)', gu: 'ગેરહાજર (A)' } },
  leave: { badge: 'info', icon: 'bi-calendar-minus', label: { en: 'Leave', hi: 'छुट्टी (L)', gu: 'રજા (L)' } },
  holiday: { badge: 'secondary', icon: 'bi-sun', label: { en: 'Holiday', hi: 'अवकाश', gu: 'રજા દિવસ' } },
};

export default function MyAttendancePage() {
  const { t, lang } = useLang();
  const { showToast } = useToast();
  const [month, setMonth] = useState(currentMonthStr());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/workers/my-attendance', { params: { month } });
      setData(res.data);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load attendance', 'danger');
    } finally {
      setLoading(false);
    }
  }, [month, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const sum = data?.summary || {};
  const records = data?.data || [];

  const dayName = (dateStr) =>
    new Date(dateStr).toLocaleDateString(
      lang === 'gu' ? 'gu-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN',
      { weekday: 'short' }
    );

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h4 className="fw-bold mb-0">
            <i className="bi bi-calendar2-check-fill text-success me-2" />
            {t('menu.my_attendance')}
          </h4>
          {data?.worker && (
            <small className="text-muted">
              {data.worker.name} ({data.worker.workerCode}) &bull; {data.worker.skillRole}
            </small>
          )}
        </div>

        <input
          type="month"
          className="form-control form-control-sm"
          style={{ width: 165 }}
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        />
      </div>

      {!loading && data && !data.linked && (
        <div className="alert alert-warning small">
          <i className="bi bi-info-circle me-2" />
          {data.message}
        </div>
      )}

      {/* 4 Mobile-Friendly KPI Summary Cards */}
      <div className="row g-2 g-md-3 mb-3">
        <div className="col-6 col-md-3">
          <div className="erp-stat-card">
            <div className="erp-stat-label">{STATUS_META.present.label[lang] || 'Present'}</div>
            <div className="erp-stat-value text-success">{sum.presentDays || 0}</div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="erp-stat-card">
            <div className="erp-stat-label">{STATUS_META.half_day.label[lang] || 'Half Day'}</div>
            <div className="erp-stat-value text-warning">{sum.halfDays || 0}</div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="erp-stat-card">
            <div className="erp-stat-label">{STATUS_META.absent.label[lang] || 'Absent'}</div>
            <div className="erp-stat-value text-danger">{sum.absentDays || 0}</div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="erp-stat-card">
            <div className="erp-stat-label">
              {lang === 'gu' ? 'કામના દિવસો' : lang === 'hi' ? 'कुल कार्य दिवस' : 'Working Days'}
            </div>
            <div className="erp-stat-value text-primary">{sum.workingDays || 0}</div>
            <div className="erp-stat-sub">
              {t('modules.frames')}: <strong>{formatNumber(sum.framesProduced || 0)}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Day-wise Hazri Table */}
      <div className="erp-card p-3">
        <div className="table-responsive">
          <table className="table table-hover mb-0">
            <thead>
              <tr>
                <th>{t('common.date')}</th>
                <th>{lang === 'gu' ? 'વાર' : lang === 'hi' ? 'दिन' : 'Day'}</th>
                <th>{t('common.status')}</th>
                <th>In / Out</th>
                <th className="text-end">OT (hrs)</th>
                <th>{t('common.notes')}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6" className="text-center py-4">{t('common.loading')}</td></tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center text-muted py-4">
                    <i className="bi bi-calendar-x display-6 d-block mb-2 opacity-50" />
                    {t('common.noData')}
                  </td>
                </tr>
              ) : (
                records.map((r) => {
                  const meta = STATUS_META[r.status] || STATUS_META.present;
                  return (
                    <tr key={r._id}>
                      <td className="fw-semibold text-nowrap">{formatDate(r.date)}</td>
                      <td className="small text-muted">{dayName(r.date)}</td>
                      <td>
                        <span className={`badge text-bg-${meta.badge}`}>
                          <i className={`bi ${meta.icon} me-1`} />
                          {meta.label[lang] || r.status}
                        </span>
                      </td>
                      <td className="small text-nowrap">{r.checkIn || '-'} / {r.checkOut || '-'}</td>
                      <td className="text-end">{r.overtimeHours || 0}</td>
                      <td className="small text-muted">{r.notes || '-'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
