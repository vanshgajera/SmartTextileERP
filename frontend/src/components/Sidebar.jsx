import React from 'react';
import { NavLink } from 'react-router-dom';
import { SIDEBAR_GROUPS } from '../config/menus';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';

export default function Sidebar({ collapsed, mobileOpen, onCloseMobile }) {
  const { canAccess } = useAuth();
  const { t } = useLang();

  return (
    <>
      {mobileOpen && <div className="erp-backdrop d-lg-none" onClick={onCloseMobile} />}
      <aside className={`erp-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        <NavLink to="/" className="erp-brand" onClick={onCloseMobile}>
          <div className="erp-brand-icon">
            <i className="bi bi-patch-check-fill" />
          </div>
          <div className="erp-brand-text overflow-hidden">
            <div className="erp-brand-title">{t('brand.name')}</div>
            <div className="erp-brand-sub">{t('brand.sub')}</div>
          </div>
        </NavLink>

        <div className="erp-nav-scroll">
          {SIDEBAR_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) => canAccess(item.key));
            if (visibleItems.length === 0) return null;
            return (
              <div key={group.sectionKey}>
                <div className="erp-nav-section">{t(group.sectionKey)}</div>
                {visibleItems.map((item) => {
                  const label = t(item.labelKey);
                  return (
                    <NavLink
                      key={item.key}
                      to={item.path}
                      end={item.path === '/'}
                      onClick={onCloseMobile}
                      title={collapsed ? label : undefined}
                      className={({ isActive }) => `erp-nav-link ${isActive ? 'active' : ''}`}
                    >
                      <i className={`bi ${item.icon}`} />
                      <span className="erp-nav-text flex-grow-1 text-truncate">{label}</span>
                    </NavLink>
                  );
                })}
              </div>
            );
          })}
        </div>

        <div className="p-2 border-top border-secondary border-opacity-25 text-center">
          <span className="erp-nav-text text-secondary" style={{ fontSize: '0.7rem' }}>
            {t('brand.footer')}
          </span>
        </div>
      </aside>
    </>
  );
}
