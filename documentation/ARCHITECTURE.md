# Smart Embroidery & Textile Management System — Architecture & Phase 1 Guide

## 1. System Architecture

```mermaid
flowchart LR
  UI["React.js + Bootstrap 5 + Chart.js (Vite :5173)"] -->|Axios REST + JWT| API["Node.js + Express.js API (:5000)"]
  API -->|Mongoose ODM| DB[("MongoDB: smart_textile_erp")]
  API -->|HTTP JSON Bridge| PY["Python FastAPI AI/ML Service (:8000)"]
  PY -->|PyMongo + Pandas + Scikit-learn| DB
```

- **Frontend (`frontend/`)**: Responsive ERP web app with Bootstrap 5, collapsible sidebar, light/dark mode, Chart.js analytics, Axios JWT interceptors, and role-gated navigation.
- **Main Backend (`backend/`)**: Node.js + Express + Mongoose REST API handling Authentication, RBAC, Audit Logging, Company Profile, File Uploads, Dashboard Aggregations, and proxying AI calls.
- **AI/ML Service (`python-ai/`)**: Python FastAPI microservice sharing the exact same MongoDB database (`smart_textile_erp`). Enforces a strict **no fake predictions** policy by checking collection readiness thresholds first.

## 2. MongoDB Collections (20 Mongoose Models)

| # | Model | Collection | Key Relationships & Indexes |
|---|-------|------------|-----------------------------|
| 1 | `Company` | `companies` | GSTIN/PAN/IFSC/pincode validators, `updatedBy -> User` |
| 2 | `User` | `users` | Unique `email`, bcrypt password hash, 5 roles, `workerRef -> Worker` |
| 3 | `Customer` | `customers` | Text search index, `stateCode` index, GSTIN validator |
| 4 | `Supplier` | `suppliers` | Text search index, material categories |
| 5 | `Worker` | `workers` | Unique `workerCode`, monthly/daily/per-piece pay fields |
| 6 | `Machine` | `machines` | Unique `machineNumber`, embedded `maintenanceLogs` |
| 7 | `Design` | `designs` | Unique `designCode`, thread color palette, default HSN/SAC & GST |
| 8 | `Material` | `materials` | Unified fabric/thread/zari/needle ledger; auto computes `availableStock` & `stockValue` |
| 9 | `InventoryTransaction` | `inventorytransactions` | Immutable stock movement trail |
| 10 | `Purchase` | `purchases` | Unique `purchaseNumber`, `supplier -> Supplier`, line-level GST |
| 11 | `Order` | `orders` | Unique `orderNumber`, `customer -> Customer`, `design -> Design` |
| 12 | `Production` | `productions` | Links `Order`, `Design`, `Machine`, `Worker` |
| 13 | `MaterialConsumption` | `materialconsumptions` | Auto computes `remainingQuantity` and `wasteQuantity` |
| 14 | `Invoice` | `invoices` | Unique `invoiceNumber`, partial unique active invoice per `order`, immutable company/customer snapshots, credit/debit notes, `auditHistory` |
| 15 | `Payment` | `payments` | Unique `paymentNumber`, links customer/supplier/worker & invoice/order/purchase |
| 16 | `Expense` | `expenses` | `isCostOfMaterial` flag prevents double-counting in Profit & Loss |
| 17 | `Attendance` | `attendances` | Unique composite index `(worker, date)` |
| 18 | `Prediction` | `predictions` | Stores ML outputs, confidence & `insufficient_data` statuses |
| 19 | `AuditLog` | `auditlogs` | Security trail of logins, role changes, uploads, and mutations |
| 20 | `Counter` | `counters` | Atomic sequential numbering helper (`INV`, `ORD`, `PO`, `PAY`) |

## 3. Role-Based Access Control (RBAC)

- **Admin / Owner (`admin`)**: Full access to all 17 modules, Company Profile edits, Users & Roles, Audit Logs.
- **Manager (`manager`)**: Dashboard, Masters, Inventory, Purchases, Orders, Production, Invoices, Payments, Expenses, Reports, AI.
- **Accountant (`accountant`)**: Dashboard, Customers, Suppliers, Purchases, Orders (view), GST Invoices, Payments, Expenses, Reports, AI.
- **Production Manager (`production_manager`)**: Dashboard, Workers, Machines, Designs, Fabrics, Threads, Orders, Production, Consumption, Reports, AI.
- **Worker (`worker`)**: Dashboard, Designs (view), Orders (assigned view), Production (status updates).

## 4. Phase Roadmap

- **Phase 1 (Complete)**: Architecture, 20 MongoDB models, JWT Auth & RBAC, Audit Logs, Company Profile CRUD + Logo Upload, Users & Roles CRUD, Live MongoDB Dashboard (15 cards + 3 charts), Python FastAPI MongoDB Bridge, Seed Script.
- **Phase 2**: Customers, Suppliers, Workers & Attendance, Machines & Maintenance, Embroidery Designs (with image upload).
- **Phase 3**: Fabric / Kapad Stock, Thread & Raw Materials, Purchase Management (with GST + inventory transactions + invoice upload).
- **Phase 4**: Embroidery Orders, Production Management (auto daily/weekly/monthly), Fabric & Thread Consumption (auto inventory deduction/return/wastage).
- **Phase 5**: GST Billing & Tax Invoices (PDF download, print, credit/debit notes, audit trail), Payment Management, Expenses Management.
- **Phase 6**: Monthly & Yearly Reports (PDF & Excel exports), Python Scikit-learn AI/ML Predictions (all 7 models with Matplotlib/Chart.js charts).
