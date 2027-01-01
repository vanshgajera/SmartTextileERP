import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { LanguageProvider } from './context/LanguageContext';
import { ConfirmProvider } from './context/ConfirmContext';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import CompanyProfile from './pages/CompanyProfile';
import MyAttendancePage from './pages/MyAttendancePage';
import CustomersPage from './pages/CustomersPage';
import SuppliersPage from './pages/SuppliersPage';
import WorkersPage from './pages/WorkersPage';
import MachinesPage from './pages/MachinesPage';
import DesignsPage from './pages/DesignsPage';
import MaterialsPage from './pages/MaterialsPage';
import PurchasesPage from './pages/PurchasesPage';
import OrdersPage from './pages/OrdersPage';
import ProductionPage from './pages/ProductionPage';
import ConsumptionPage from './pages/ConsumptionPage';
import InvoicesPage from './pages/InvoicesPage';
import PaymentsPage from './pages/PaymentsPage';
import ExpensesPage from './pages/ExpensesPage';
import ReportsPage from './pages/ReportsPage';
import AiPredictionsPage from './pages/AiPredictionsPage';
import UsersManagement from './pages/UsersManagement';
import AuditLogs from './pages/AuditLogs';

export default function App() {
  return (
    <LanguageProvider>
      <ThemeProvider>
        <ToastProvider>
          <ConfirmProvider>
            <AuthProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
                  <Route index element={<Dashboard />} />
                  <Route path="my-attendance" element={<ProtectedRoute moduleKey="my_attendance"><MyAttendancePage /></ProtectedRoute>} />
                  <Route path="company" element={<ProtectedRoute moduleKey="company"><CompanyProfile /></ProtectedRoute>} />
                  <Route path="customers" element={<ProtectedRoute moduleKey="customers"><CustomersPage /></ProtectedRoute>} />
                  <Route path="suppliers" element={<ProtectedRoute moduleKey="suppliers"><SuppliersPage /></ProtectedRoute>} />
                  <Route path="workers" element={<ProtectedRoute moduleKey="workers"><WorkersPage /></ProtectedRoute>} />
                  <Route path="machines" element={<ProtectedRoute moduleKey="machines"><MachinesPage /></ProtectedRoute>} />
                  <Route path="designs" element={<ProtectedRoute moduleKey="designs"><DesignsPage /></ProtectedRoute>} />
                  <Route path="fabrics" element={<ProtectedRoute moduleKey="fabrics"><MaterialsPage mode="fabric" /></ProtectedRoute>} />
                  <Route path="threads" element={<ProtectedRoute moduleKey="threads"><MaterialsPage mode="thread" /></ProtectedRoute>} />
                  <Route path="purchases" element={<ProtectedRoute moduleKey="purchases"><PurchasesPage /></ProtectedRoute>} />
                  <Route path="orders" element={<ProtectedRoute moduleKey="orders"><OrdersPage /></ProtectedRoute>} />
                  <Route path="production" element={<ProtectedRoute moduleKey="production"><ProductionPage /></ProtectedRoute>} />
                  <Route path="consumption" element={<ProtectedRoute moduleKey="consumption"><ConsumptionPage /></ProtectedRoute>} />
                  <Route path="invoices" element={<ProtectedRoute moduleKey="invoices"><InvoicesPage /></ProtectedRoute>} />
                  <Route path="payments" element={<ProtectedRoute moduleKey="payments"><PaymentsPage /></ProtectedRoute>} />
                  <Route path="expenses" element={<ProtectedRoute moduleKey="expenses"><ExpensesPage /></ProtectedRoute>} />
                  <Route path="reports" element={<ProtectedRoute moduleKey="reports"><ReportsPage /></ProtectedRoute>} />
                  <Route path="ai-predictions" element={<ProtectedRoute moduleKey="ai_predictions"><AiPredictionsPage /></ProtectedRoute>} />
                  <Route path="users" element={<ProtectedRoute moduleKey="users"><UsersManagement /></ProtectedRoute>} />
                  <Route path="audit-logs" element={<ProtectedRoute moduleKey="audit_logs"><AuditLogs /></ProtectedRoute>} />
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
            </AuthProvider>
          </ConfirmProvider>
        </ToastProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}
