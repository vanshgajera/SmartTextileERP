import React, { createContext, useContext, useState, useCallback } from 'react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismiss = (id) => setToasts((prev) => prev.filter((t) => t.id !== id));

  const iconMap = {
    success: 'bi-check-circle-fill',
    danger: 'bi-exclamation-triangle-fill',
    warning: 'bi-exclamation-circle-fill',
    info: 'bi-info-circle-fill',
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="erp-toast-container">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`alert alert-${t.type} d-flex align-items-center gap-2 shadow-sm mb-0 py-2 px-3`}
            role="alert"
          >
            <i className={`bi ${iconMap[t.type] || iconMap.info}`} />
            <span className="small flex-grow-1">{t.message}</span>
            <button type="button" className="btn-close btn-sm" onClick={() => dismiss(t.id)} />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);
