import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { useLang } from './LanguageContext';

const ConfirmContext = createContext(null);

export const ConfirmProvider = ({ children }) => {
  const { t } = useLang();
  const [state, setState] = useState(null); // { title, message, itemName, confirmText, requireCheck }
  const [checked, setChecked] = useState(false);
  const resolverRef = useRef(null);

  const confirmDelete = useCallback(
    ({ itemName = '', message = '', title = '' } = {}) =>
      new Promise((resolve) => {
        resolverRef.current = resolve;
        setChecked(false);
        setState({
          title: title || t('confirm.deleteTitle'),
          message: message || t('confirm.deleteMessage'),
          itemName,
        });
      }),
    [t]
  );

  const close = (result) => {
    const fn = resolverRef.current;
    resolverRef.current = null;
    setState(null);
    setChecked(false);
    if (fn) fn(result);
  };

  return (
    <ConfirmContext.Provider value={{ confirmDelete }}>
      {children}
      {state && (
        <div
          className="modal show d-block"
          style={{ background: 'rgba(15, 23, 42, 0.65)', zIndex: 1100 }}
          tabIndex="-1"
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg">
              <div className="modal-header border-bottom-0 pb-0">
                <div className="d-flex align-items-center gap-2">
                  <div
                    className="rounded-circle d-flex align-items-center justify-content-center"
                    style={{ width: 42, height: 42, background: 'rgba(220,38,38,0.12)', color: '#dc2626' }}
                  >
                    <i className="bi bi-shield-exclamation fs-5" />
                  </div>
                  <h5 className="modal-title fs-6 fw-bold mb-0">{state.title}</h5>
                </div>
                <button type="button" className="btn-close" onClick={() => close(false)} />
              </div>

              <div className="modal-body pt-3">
                <p className="mb-2 small text-body">{state.message}</p>
                {state.itemName && (
                  <div className="p-2 px-3 rounded border bg-body-tertiary fw-semibold small mb-3 text-danger">
                    <i className="bi bi-trash3 me-2" />
                    {state.itemName}
                  </div>
                )}

                <div className="form-check p-2 ps-5 rounded border border-danger border-opacity-25 bg-danger bg-opacity-10">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="confirmDeletePermissionChk"
                    checked={checked}
                    onChange={(e) => setChecked(e.target.checked)}
                  />
                  <label className="form-check-label small fw-semibold text-body" htmlFor="confirmDeletePermissionChk">
                    {t('confirm.permissionLabel')}
                  </label>
                </div>
              </div>

              <div className="modal-footer border-top-0 pt-1">
                <button type="button" className="btn btn-sm btn-outline-secondary px-3" onClick={() => close(false)}>
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger px-3 fw-semibold"
                  disabled={!checked}
                  onClick={() => close(true)}
                >
                  <i className="bi bi-trash3 me-1" />
                  {t('confirm.confirmBtn')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
};

export const useConfirm = () => useContext(ConfirmContext);
