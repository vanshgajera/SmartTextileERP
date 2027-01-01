export const SIDEBAR_GROUPS = [
  {
    sectionKey: 'sections.overview',
    items: [
      { key: 'dashboard', labelKey: 'menu.dashboard', path: '/', icon: 'bi-speedometer2' },
      { key: 'my_attendance', labelKey: 'menu.my_attendance', path: '/my-attendance', icon: 'bi-calendar2-check' },
      { key: 'company', labelKey: 'menu.company', path: '/company', icon: 'bi-building-gear' },
    ],
  },
  {
    sectionKey: 'sections.masters',
    items: [
      { key: 'customers', labelKey: 'menu.customers', path: '/customers', icon: 'bi-people' },
      { key: 'suppliers', labelKey: 'menu.suppliers', path: '/suppliers', icon: 'bi-truck' },
      { key: 'workers', labelKey: 'menu.workers', path: '/workers', icon: 'bi-person-badge' },
      { key: 'machines', labelKey: 'menu.machines', path: '/machines', icon: 'bi-cpu' },
      { key: 'designs', labelKey: 'menu.designs', path: '/designs', icon: 'bi-palette2' },
    ],
  },
  {
    sectionKey: 'sections.inventory',
    items: [
      { key: 'fabrics', labelKey: 'menu.fabrics', path: '/fabrics', icon: 'bi-layers' },
      { key: 'threads', labelKey: 'menu.threads', path: '/threads', icon: 'bi-disc' },
      { key: 'purchases', labelKey: 'menu.purchases', path: '/purchases', icon: 'bi-cart-plus' },
    ],
  },
  {
    sectionKey: 'sections.production',
    items: [
      { key: 'orders', labelKey: 'menu.orders', path: '/orders', icon: 'bi-bag-check' },
      { key: 'production', labelKey: 'menu.production', path: '/production', icon: 'bi-gear-wide-connected' },
      { key: 'consumption', labelKey: 'menu.consumption', path: '/consumption', icon: 'bi-arrow-left-right' },
    ],
  },
  {
    sectionKey: 'sections.billing',
    items: [
      { key: 'invoices', labelKey: 'menu.invoices', path: '/invoices', icon: 'bi-receipt-cutoff' },
      { key: 'payments', labelKey: 'menu.payments', path: '/payments', icon: 'bi-cash-stack' },
      { key: 'expenses', labelKey: 'menu.expenses', path: '/expenses', icon: 'bi-wallet2' },
    ],
  },
  {
    sectionKey: 'sections.analytics',
    items: [
      { key: 'reports', labelKey: 'menu.reports', path: '/reports', icon: 'bi-file-earmark-bar-graph' },
      { key: 'ai_predictions', labelKey: 'menu.ai_predictions', path: '/ai-predictions', icon: 'bi-stars' },
    ],
  },
  {
    sectionKey: 'sections.admin',
    items: [
      { key: 'users', labelKey: 'menu.users', path: '/users', icon: 'bi-shield-lock' },
      { key: 'audit_logs', labelKey: 'menu.audit_logs', path: '/audit-logs', icon: 'bi-journal-text' },
    ],
  },
];

export const ALL_MODULE_ITEMS = SIDEBAR_GROUPS.flatMap((g) => g.items);
