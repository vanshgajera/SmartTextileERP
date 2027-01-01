import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ moduleKey, children }) {
  const { user, loading, canAccess } = useAuth();

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center vh-100">
        <div className="text-center">
          <div className="spinner-border text-primary mb-2" role="status" />
          <div className="text-muted small">Loading Smart Textile ERP...</div>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (moduleKey && !canAccess(moduleKey)) {
    return (
      <div className="erp-card p-5 text-center my-4">
        <i className="bi bi-shield-exclamation text-danger display-4" />
        <h4 className="mt-3">Access Restricted</h4>
        <p className="text-muted mb-0">
          Your role (<strong>{user.roleLabel || user.role}</strong>) does not have permission to view this module.
        </p>
      </div>
    );
  }

  return children;
}
