import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLang } from '../context/LanguageContext';

const DEMO_ACCOUNTS = [
  { role: 'Admin / Owner', email: 'admin@smarttextile.in', badge: 'danger' },
  { role: 'Manager', email: 'manager@smarttextile.in', badge: 'primary' },
  { role: 'Accountant', email: 'accountant@smarttextile.in', badge: 'success' },
  { role: 'Production Mgr', email: 'production@smarttextile.in', badge: 'warning' },
  { role: 'Worker', email: 'worker@smarttextile.in', badge: 'secondary' },
];

export default function Login() {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [email, setEmail] = useState('admin@smarttextile.in');
  const [password, setPassword] = useState('Password@123');
  const [regForm, setRegForm] = useState({ name: '', companyName: '', email: '', mobile: '', password: '' });
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { login, register } = useAuth();
  const { showToast } = useToast();
  const { lang, setLang, t, languages } = useLang();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      showToast(`Welcome, ${user.name}! (ID: ${user.tenantId})`, 'success');
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await register(regForm);
      showToast(`Account created! Your Unique Factory ID: ${data.user.tenantId}`, 'success');
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card bg-body row g-0">
        <div className="col-lg-5 login-hero p-4 p-lg-5 d-flex flex-column justify-content-between">
          <div>
            <div className="d-flex align-items-center gap-3 mb-4">
              <div className="erp-brand-icon" style={{ width: 46, height: 46, fontSize: '1.4rem' }}>
                <i className="bi bi-patch-check-fill" />
              </div>
              <div>
                <h4 className="mb-0 fw-bold text-white">{t('brand.name')}</h4>
                <small className="text-warning opacity-75">{t('brand.sub')}</small>
              </div>
            </div>
            <h5 className="fw-semibold text-white mt-4 mb-3">{t('brand.heroTitle')}</h5>
            <p className="text-white-50 small mb-4">{t('brand.heroSub')}</p>
            <div className="d-flex flex-column gap-2 small text-white-50">
              <div><i className="bi bi-shield-lock text-warning me-2" />Private Isolated Workspace per Factory ID</div>
              <div><i className="bi bi-check2-circle text-warning me-2" />All 17 ERP Modules + Live AI Assistant</div>
              <div><i className="bi bi-check2-circle text-warning me-2" />English • हिंदी • ગુજરાતી</div>
              <div><i className="bi bi-check2-circle text-warning me-2" />GST Tax Invoices (PDF &amp; WhatsApp)</div>
            </div>
          </div>
          <div className="pt-4 mt-4 border-top border-secondary border-opacity-25 small text-white-50">
            {t('brand.footer')}
          </div>
        </div>

        <div className="col-lg-7 p-4 p-lg-5">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div className="btn-group btn-group-sm">
              <button
                type="button"
                className={`btn ${mode === 'login' ? 'btn-erp-primary fw-semibold' : 'btn-outline-secondary'}`}
                onClick={() => { setMode('login'); setError(''); }}
              >
                <i className="bi bi-box-arrow-in-right me-1" /> Sign In
              </button>
              <button
                type="button"
                className={`btn ${mode === 'register' ? 'btn-erp-primary fw-semibold' : 'btn-outline-secondary'}`}
                onClick={() => { setMode('register'); setError(''); }}
              >
                <i className="bi bi-person-plus-fill me-1" /> Register New Factory
              </button>
            </div>

            <div className="btn-group btn-group-sm">
              {languages.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  className={`btn ${lang === l.code ? 'btn-erp-primary fw-semibold' : 'btn-outline-secondary'}`}
                  onClick={() => setLang(l.code)}
                >
                  {l.native}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="alert alert-danger py-2 px-3 small d-flex align-items-center gap-2">
              <i className="bi bi-exclamation-triangle-fill" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'login' ? (
            <>
              <h4 className="fw-bold mb-1">{t('login.title')}</h4>
              <p className="text-muted small mb-4">{t('login.subtitle')}</p>

              <form onSubmit={handleLogin}>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">{t('login.email')}</label>
                  <div className="input-group">
                    <span className="input-group-text"><i className="bi bi-envelope" /></span>
                    <input type="email" className="form-control" required value={email} onChange={(e) => setEmail(e.target.value)} />
                  </div>
                </div>
                <div className="mb-4">
                  <label className="form-label small fw-semibold">{t('login.password')}</label>
                  <div className="input-group">
                    <span className="input-group-text"><i className="bi bi-lock" /></span>
                    <input type={showPwd ? 'text' : 'password'} className="form-control" required value={password} onChange={(e) => setPassword(e.target.value)} />
                    <button type="button" className="btn btn-outline-secondary" onClick={() => setShowPwd((p) => !p)}>
                      <i className={`bi ${showPwd ? 'bi-eye-slash' : 'bi-eye'}`} />
                    </button>
                  </div>
                </div>
                <button type="submit" className="btn btn-erp-primary w-100 py-2 fw-semibold" disabled={submitting}>
                  {submitting ? t('login.signingIn') : <><i className="bi bi-box-arrow-in-right me-2" />{t('login.signIn')}</>}
                </button>
              </form>

              <div className="mt-4 pt-3 border-top">
                <div className="small fw-semibold text-muted mb-2">{t('login.quickRoles')} (<code>Password@123</code> &bull; ID: <code>FCT-1001</code>)</div>
                <div className="row g-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <div className="col-6 col-sm-4" key={acc.email}>
                      <button type="button" className="login-role-btn w-100" onClick={() => { setEmail(acc.email); setPassword('Password@123'); }}>
                        <span className={`badge text-bg-${acc.badge} me-1`} style={{ fontSize: '0.6rem' }}>&bull;</span>
                        <span className="fw-semibold">{acc.role}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <h4 className="fw-bold mb-1">Register New Factory Account</h4>
              <p className="text-muted small mb-3">
                Get your own <strong>Unique Factory ID</strong> &amp; 100% private workspace. Your machines, orders, workers, and bills are visible only to you.
              </p>

              <form onSubmit={handleRegister}>
                <div className="row g-2">
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Owner Name *</label>
                    <input className="form-control" required placeholder="e.g. Manu Bhai" value={regForm.name} onChange={(e) => setRegForm({ ...regForm, name: e.target.value })} />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Factory / Company Name *</label>
                    <input className="form-control" required placeholder="e.g. Manu Embroidery Works" value={regForm.companyName} onChange={(e) => setRegForm({ ...regForm, companyName: e.target.value })} />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Email *</label>
                    <input type="email" className="form-control" required placeholder="manu@company.in" value={regForm.email} onChange={(e) => setRegForm({ ...regForm, email: e.target.value })} />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Mobile *</label>
                    <input className="form-control" required placeholder="9876543210" value={regForm.mobile} onChange={(e) => setRegForm({ ...regForm, mobile: e.target.value })} />
                  </div>
                  <div className="col-12 mb-2">
                    <label className="form-label small fw-semibold">Password (min 6 chars) *</label>
                    <input type="password" className="form-control" required minLength={6} value={regForm.password} onChange={(e) => setRegForm({ ...regForm, password: e.target.value })} />
                  </div>
                </div>
                <button type="submit" className="btn btn-erp-primary w-100 py-2 fw-semibold mt-2" disabled={submitting}>
                  {submitting ? 'Creating Private Workspace...' : <><i className="bi bi-shield-check me-2" />Create Account &amp; Generate Unique ID</>}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
