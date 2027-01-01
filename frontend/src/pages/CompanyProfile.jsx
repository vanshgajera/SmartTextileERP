import React, { useEffect, useState } from 'react';
import api, { assetUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLang } from '../context/LanguageContext';

const EMPTY_FORM = {
  companyName: '',
  ownerName: '',
  tagline: 'Manufacturing & Supply of Embroidery & Textile Job Work',
  website: '',
  gstin: '',
  panNumber: '',
  address: '',
  state: 'Gujarat',
  stateCode: '24',
  city: '',
  pincode: '',
  mobile: '',
  email: '',
  bankName: '',
  branchName: '',
  accountNumber: '',
  ifscCode: '',
  invoicePrefix: 'SHE',
  financialYear: '2026-27',
  termsAndConditions: '',
};

export default function CompanyProfile() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t } = useLang();
  const isAdmin = user?.role === 'admin';

  const [form, setForm] = useState(EMPTY_FORM);
  const [states, setStates] = useState([]);
  const [logoPath, setLogoPath] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const loadCompany = async () => {
      try {
        const { data } = await api.get('/company');
        setStates(data.states || []);
        if (data.data) {
          setForm({
            companyName: data.data.companyName || '',
            ownerName: data.data.ownerName || '',
            tagline: data.data.tagline || 'Manufacturing & Supply of Embroidery & Textile Job Work',
            website: data.data.website || '',
            gstin: data.data.gstin || '',
            panNumber: data.data.panNumber || '',
            address: data.data.address || '',
            state: data.data.state || 'Gujarat',
            stateCode: data.data.stateCode || '24',
            city: data.data.city || '',
            pincode: data.data.pincode || '',
            mobile: data.data.mobile || '',
            email: data.data.email || '',
            bankName: data.data.bankName || '',
            branchName: data.data.branchName || '',
            accountNumber: data.data.accountNumber || '',
            ifscCode: data.data.ifscCode || '',
            invoicePrefix: data.data.invoicePrefix || 'SHE',
            financialYear: data.data.financialYear || '2026-27',
            termsAndConditions: data.data.termsAndConditions || '',
          });
          setLogoPath(data.data.logo || '');
        }
      } catch (err) {
        showToast(err.response?.data?.message || 'Failed to load company profile.', 'danger');
      } finally {
        setLoading(false);
      }
    };
    loadCompany();
  }, [showToast]);

  const handleStateChange = (code) => {
    const matched = states.find((s) => s.code === code);
    setForm((prev) => ({
      ...prev,
      stateCode: code,
      state: matched ? matched.name : prev.state,
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/company', form);
      showToast(data.message || 'Company profile saved!', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Validation error while saving profile.', 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('logo', file);
      const { data } = await api.post('/company/logo', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setLogoPath(data.logo);
      showToast('Company logo updated!', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Logo upload failed.', 'danger');
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" />
      </div>
    );
  }

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h4 className="fw-bold mb-0">{t('company.title')}</h4>
          <small className="text-muted">{t('company.subtitle')}</small>
        </div>
        <span className="badge text-bg-success"><i className="bi bi-check-circle me-1" />{t('common.liveModule')}</span>
      </div>

      <form onSubmit={handleSave}>
        <div className="row g-4">
          {/* Logo Card */}
          <div className="col-lg-4">
            <div className="erp-card p-4 text-center h-100">
              <h6 className="fw-bold mb-3">{t('company.logo')}</h6>
              <div
                className="mx-auto mb-3 rounded-3 border d-flex align-items-center justify-content-center overflow-hidden bg-body-tertiary"
                style={{ width: 160, height: 160 }}
              >
                {logoPath ? (
                  <img src={assetUrl(logoPath)} alt="Company Logo" className="img-fluid" style={{ maxHeight: '100%', objectFit: 'contain' }} />
                ) : (
                  <div className="text-muted">
                    <i className="bi bi-building display-4 d-block mb-1" />
                    <small>No Logo</small>
                  </div>
                )}
              </div>

              {isAdmin && (
                <>
                  <label className="btn btn-sm btn-outline-primary">
                    <i className="bi bi-upload me-1" />
                    {uploading ? 'Uploading...' : 'Upload Logo'}
                    <input type="file" accept="image/*" hidden disabled={uploading} onChange={handleLogoUpload} />
                  </label>
                  <div className="text-muted small mt-2">PNG, JPG, WEBP or SVG (max 5 MB)</div>
                </>
              )}

              <hr className="my-4" />
              <div className="text-start small">
                <div className="fw-semibold mb-1">Invoice Preview Header</div>
                <div className="p-2 rounded border bg-body-tertiary">
                  <div className="fw-bold">{form.companyName || 'Company Name'}</div>
                  <div className="text-muted">{form.city || 'City'}, {form.state} ({form.stateCode})</div>
                  <div className="text-muted">GSTIN: {form.gstin || '-'}</div>
                  <div className="text-muted">Prefix: <strong>{form.invoicePrefix}</strong> &bull; FY: <strong>{form.financialYear}</strong></div>
                </div>
              </div>
            </div>
          </div>

          {/* Details Form */}
          <div className="col-lg-8">
            <div className="erp-card p-4 mb-4">
              <h6 className="fw-bold mb-3"><i className="bi bi-info-circle me-2 text-primary" />{t('company.businessTax')}</h6>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Company Name *</label>
                  <input className="form-control" required disabled={!isAdmin} value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Owner Name *</label>
                  <input className="form-control" required disabled={!isAdmin} value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} />
                </div>
                <div className="col-md-8">
                  <label className="form-label small fw-semibold">Invoice Tagline Bar Text</label>
                  <input className="form-control" disabled={!isAdmin} placeholder="Manufacturing & Supply of Embroidery & Textile Job Work" value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Website</label>
                  <input className="form-control" disabled={!isAdmin} placeholder="www.yourcompany.com" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">GST Number (GSTIN) *</label>
                  <input
                    className="form-control text-uppercase"
                    required
                    disabled={!isAdmin}
                    maxLength={15}
                    placeholder="24AABCS1429B1Z1"
                    value={form.gstin}
                    onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">PAN Number</label>
                  <input
                    className="form-control text-uppercase"
                    disabled={!isAdmin}
                    maxLength={10}
                    placeholder="AABCS1429B"
                    value={form.panNumber}
                    onChange={(e) => setForm({ ...form, panNumber: e.target.value.toUpperCase() })}
                  />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold">Address *</label>
                  <textarea className="form-control" rows={2} required disabled={!isAdmin} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                </div>
                <div className="col-md-5">
                  <label className="form-label small fw-semibold">State &amp; Code *</label>
                  <select className="form-select" disabled={!isAdmin} value={form.stateCode} onChange={(e) => handleStateChange(e.target.value)}>
                    {states.map((s) => (
                      <option key={s.code} value={s.code}>{s.code} — {s.name}</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">City *</label>
                  <input className="form-control" required disabled={!isAdmin} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-semibold">Pincode *</label>
                  <input className="form-control" required maxLength={6} disabled={!isAdmin} value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Mobile Number *</label>
                  <input className="form-control" required disabled={!isAdmin} value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Email *</label>
                  <input type="email" className="form-control" required disabled={!isAdmin} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
              </div>
            </div>

            <div className="erp-card p-4 mb-4">
              <h6 className="fw-bold mb-3"><i className="bi bi-bank me-2 text-primary" />{t('company.bankInvoice')}</h6>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Bank Name</label>
                  <input className="form-control" disabled={!isAdmin} value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Branch Name</label>
                  <input className="form-control" disabled={!isAdmin} value={form.branchName} onChange={(e) => setForm({ ...form, branchName: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Account Number</label>
                  <input className="form-control" disabled={!isAdmin} value={form.accountNumber} onChange={(e) => setForm({ ...form, accountNumber: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">IFSC Code</label>
                  <input className="form-control text-uppercase" maxLength={11} disabled={!isAdmin} value={form.ifscCode} onChange={(e) => setForm({ ...form, ifscCode: e.target.value.toUpperCase() })} />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Invoice Prefix</label>
                  <input className="form-control text-uppercase" maxLength={10} disabled={!isAdmin} value={form.invoicePrefix} onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value.toUpperCase() })} />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Financial Year</label>
                  <input className="form-control" placeholder="2026-27" disabled={!isAdmin} value={form.financialYear} onChange={(e) => setForm({ ...form, financialYear: e.target.value })} />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold">Invoice Terms &amp; Conditions</label>
                  <textarea className="form-control" rows={3} disabled={!isAdmin} value={form.termsAndConditions} onChange={(e) => setForm({ ...form, termsAndConditions: e.target.value })} />
                </div>
              </div>
            </div>

            {isAdmin && (
              <div className="d-flex justify-content-end">
                <button type="submit" className="btn btn-erp-primary px-4" disabled={saving}>
                  <i className="bi bi-check2-circle me-2" />
                  {saving ? t('common.saving') : t('company.saveBtn')}
                </button>
              </div>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
