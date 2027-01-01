import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useLang } from '../context/LanguageContext';

export default function Topbar({ onToggleSidebar }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const { lang, setLang, t, languages } = useLang();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [companyInfo, setCompanyInfo] = useState(null);
  const [showPwdModal, setShowPwdModal] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '' });
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const [notifRes, compRes] = await Promise.all([
          api.get('/dashboard/notifications'),
          api.get('/company'),
        ]);
        setNotifications(notifRes.data.data || []);
        setCompanyInfo(compRes.data.data || null);
      } catch {
        // ignore quietly
      }
    };
    fetchStatus();
  }, []);

  const todayLabel = new Date().toLocaleDateString(
    lang === 'hi' ? 'hi-IN' : lang === 'gu' ? 'gu-IN' : 'en-IN',
    { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }
  );

  const handleLogout = async () => {
    await logout();
    showToast(t('topbar.logout'), 'info');
    navigate('/login');
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSavingPwd(true);
    try {
      await api.put('/auth/change-password', pwdForm);
      showToast(t('topbar.updatePassword'), 'success');
      setShowPwdModal(false);
      setPwdForm({ currentPassword: '', newPassword: '' });
    } catch (err) {
      showToast(err.response?.data?.message || 'Error', 'danger');
    } finally {
      setSavingPwd(false);
    }
  };

  const initials = (user?.name || 'U').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();

  return (
    <>
      <header className="erp-topbar">
        <div className="d-flex align-items-center gap-3">
          <button type="button" className="btn btn-sm btn-outline-secondary border-0 fs-5" onClick={onToggleSidebar}>
            <i className="bi bi-list" />
          </button>

          <div className="d-none d-lg-flex align-items-center gap-3">
            <div className="d-flex align-items-center gap-2">
              <span
                className="rounded-circle bg-success d-inline-block"
                style={{ width: 8, height: 8, boxShadow: '0 0 0 3px rgba(25,135,84,0.18)' }}
                title="Active"
              />
              <span className="fw-semibold small text-body text-truncate" style={{ maxWidth: 260 }}>
                {companyInfo?.companyName || t('brand.name')}
              </span>
              {user?.tenantId && (
                <span className="badge rounded-pill text-bg-primary bg-opacity-75 fw-semibold" style={{ fontSize: '0.7rem' }} title="Your Unique Factory ID">
                  <i className="bi bi-upc-scan me-1" />
                  ID: {user.tenantId}
                </span>
              )}
              {companyInfo?.financialYear && (
                <span className="badge rounded-pill text-bg-light border text-body fw-medium" style={{ fontSize: '0.7rem' }}>
                  FY {companyInfo.financialYear}
                </span>
              )}
            </div>
            <span className="text-muted small d-none d-xl-inline border-start ps-3">
              <i className="bi bi-calendar3 me-1 text-primary" />
              {todayLabel}
            </span>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2">
          {/* Global Language Switcher: English / Hindi / Gujarati */}
          <div className="btn-group btn-group-sm" role="group" aria-label={t('topbar.language')}>
            {languages.map((l) => (
              <button
                key={l.code}
                type="button"
                className={`btn ${lang === l.code ? 'btn-erp-primary fw-semibold' : 'btn-outline-secondary'}`}
                onClick={() => setLang(l.code)}
                title={l.native}
              >
                {l.short}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-sm btn-outline-secondary rounded-circle"
            style={{ width: 36, height: 36 }}
            onClick={toggleTheme}
            title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
          >
            <i className={`bi ${theme === 'light' ? 'bi-moon-stars-fill' : 'bi-sun-fill'}`} />
          </button>

          <div className="dropdown">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary rounded-circle position-relative"
              style={{ width: 36, height: 36 }}
              data-bs-toggle="dropdown"
            >
              <i className="bi bi-bell-fill" />
              {notifications.length > 0 && (
                <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" style={{ fontSize: '0.62rem' }}>
                  {notifications.length}
                </span>
              )}
            </button>
            <div className="dropdown-menu dropdown-menu-end shadow p-0" style={{ width: 320 }}>
              <div className="p-2 px-3 border-bottom fw-semibold small d-flex justify-content-between">
                <span>{t('topbar.factoryAlerts')}</span>
                <span className="badge text-bg-light">{notifications.length}</span>
              </div>
              <div style={{ maxHeight: 280, overflowY: 'auto' }}>
                {notifications.length === 0 ? (
                  <div className="p-3 text-center text-muted small">{t('topbar.noAlerts')}</div>
                ) : (
                  notifications.map((n) => (
                    <button key={n.id} type="button" className="dropdown-item py-2 px-3 border-bottom text-wrap" onClick={() => navigate(n.module)}>
                      <div className="d-flex align-items-center gap-2">
                        <span className={`badge text-bg-${n.type} rounded-circle p-1`} />
                        <strong className="small">{n.title}</strong>
                      </div>
                      <div className="small text-muted mt-1">{n.message}</div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="dropdown">
            <button type="button" className="btn btn-link text-decoration-none d-flex align-items-center gap-2 py-1 px-2 text-body" data-bs-toggle="dropdown">
              <span className="avatar-circle">{initials}</span>
              <div className="d-none d-sm-block text-start lh-sm">
                <div className="fw-semibold small">{user?.name}</div>
                <div className="text-muted" style={{ fontSize: '0.7rem' }}>{user?.roleLabel || user?.role}</div>
              </div>
              <i className="bi bi-chevron-down small text-muted" />
            </button>
            <ul className="dropdown-menu dropdown-menu-end shadow">
              <li className="px-3 py-2 border-bottom">
                <div className="fw-semibold small">{user?.name}</div>
                <div className="text-muted small">{user?.email}</div>
              </li>
              <li><button className="dropdown-item small" onClick={() => setShowPwdModal(true)}><i className="bi bi-key me-2" /> {t('topbar.changePassword')}</button></li>
              <li><hr className="dropdown-divider" /></li>
              <li><button className="dropdown-item small text-danger" onClick={handleLogout}><i className="bi bi-box-arrow-right me-2" /> {t('topbar.logout')}</button></li>
            </ul>
          </div>
        </div>
      </header>

      {showPwdModal && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }} tabIndex="-1">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <form onSubmit={handleChangePassword}>
                <div className="modal-header"><h5 className="modal-title fs-6 fw-bold">{t('topbar.changePassword')}</h5><button type="button" className="btn-close" onClick={() => setShowPwdModal(false)} /></div>
                <div className="modal-body">
                  <div className="mb-3"><label className="form-label small fw-semibold">{t('topbar.currentPassword')}</label><input type="password" className="form-control" required value={pwdForm.currentPassword} onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })} /></div>
                  <div className="mb-1"><label className="form-label small fw-semibold">{t('topbar.newPassword')}</label><input type="password" className="form-control" required minLength={6} value={pwdForm.newPassword} onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })} /></div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setShowPwdModal(false)}>{t('common.cancel')}</button>
                  <button type="submit" className="btn btn-sm btn-erp-primary" disabled={savingPwd}>{savingPwd ? t('common.saving') : t('topbar.updatePassword')}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
