// Indian GST States & Codes + Validation Regex Constants
const INDIAN_STATES = [
  { code: '01', name: 'Jammu and Kashmir' },
  { code: '02', name: 'Himachal Pradesh' },
  { code: '03', name: 'Punjab' },
  { code: '04', name: 'Chandigarh' },
  { code: '05', name: 'Uttarakhand' },
  { code: '06', name: 'Haryana' },
  { code: '07', name: 'Delhi' },
  { code: '08', name: 'Rajasthan' },
  { code: '09', name: 'Uttar Pradesh' },
  { code: '10', name: 'Bihar' },
  { code: '11', name: 'Sikkim' },
  { code: '12', name: 'Arunachal Pradesh' },
  { code: '13', name: 'Nagaland' },
  { code: '14', name: 'Manipur' },
  { code: '15', name: 'Mizoram' },
  { code: '16', name: 'Tripura' },
  { code: '17', name: 'Meghalaya' },
  { code: '18', name: 'Assam' },
  { code: '19', name: 'West Bengal' },
  { code: '20', name: 'Jharkhand' },
  { code: '21', name: 'Odisha' },
  { code: '22', name: 'Chhattisgarh' },
  { code: '23', name: 'Madhya Pradesh' },
  { code: '24', name: 'Gujarat' },
  { code: '26', name: 'Dadra and Nagar Haveli and Daman and Diu' },
  { code: '27', name: 'Maharashtra' },
  { code: '29', name: 'Karnataka' },
  { code: '30', name: 'Goa' },
  { code: '31', name: 'Lakshadweep' },
  { code: '32', name: 'Kerala' },
  { code: '33', name: 'Tamil Nadu' },
  { code: '34', name: 'Puducherry' },
  { code: '35', name: 'Andaman and Nicobar Islands' },
  { code: '36', name: 'Telangana' },
  { code: '37', name: 'Andhra Pradesh' },
  { code: '38', name: 'Ladakh' },
];

const ROLES = {
  ADMIN: 'admin',
  MANAGER: 'manager',
  ACCOUNTANT: 'accountant',
  PRODUCTION_MANAGER: 'production_manager',
  WORKER: 'worker',
};

const ALL_ROLES = Object.values(ROLES);

const ROLE_LABELS = {
  admin: 'Admin / Owner',
  manager: 'Manager',
  accountant: 'Accountant',
  production_manager: 'Production Manager',
  worker: 'Worker',
};

// Standard Indian regulatory format validators
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const PINCODE_REGEX = /^[1-9][0-9]{5}$/;
const PHONE_REGEX = /^[6-9][0-9]{9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Module permission matrix for APIs and Sidebar visibility
const MODULE_PERMISSIONS = {
  dashboard: ['admin', 'manager', 'accountant', 'production_manager', 'worker'],
  my_attendance: ['worker'],
  company: ['admin'],
  users: ['admin'],
  customers: ['admin', 'manager', 'accountant'],
  suppliers: ['admin', 'manager', 'accountant'],
  workers: ['admin', 'manager', 'production_manager'],
  machines: ['admin', 'manager', 'production_manager'],
  designs: ['admin', 'manager', 'production_manager', 'worker'],
  fabrics: ['admin', 'manager', 'production_manager'],
  threads: ['admin', 'manager', 'production_manager'],
  purchases: ['admin', 'manager', 'accountant'],
  orders: ['admin', 'manager', 'accountant', 'production_manager', 'worker'],
  production: ['admin', 'manager', 'production_manager', 'worker'],
  consumption: ['admin', 'manager', 'production_manager'],
  invoices: ['admin', 'manager', 'accountant'],
  payments: ['admin', 'manager', 'accountant'],
  expenses: ['admin', 'manager', 'accountant'],
  reports: ['admin', 'manager', 'accountant', 'production_manager'],
  ai_predictions: ['admin', 'manager', 'accountant', 'production_manager'],
  audit_logs: ['admin'],
};

module.exports = {
  INDIAN_STATES,
  ROLES,
  ALL_ROLES,
  ROLE_LABELS,
  GSTIN_REGEX,
  PAN_REGEX,
  IFSC_REGEX,
  PINCODE_REGEX,
  PHONE_REGEX,
  EMAIL_REGEX,
  MODULE_PERMISSIONS,
};
