import React from 'react';
import { Link } from 'react-router-dom';

export default function ModuleRoadmapPage({ item }) {
  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h4 className="fw-bold mb-0">
            <i className={`bi ${item.icon} me-2 text-primary`} />
            {item.label}
          </h4>
          <small className="text-muted">MongoDB schema &amp; collection already provisioned in Phase 1</small>
        </div>
        <span className="badge text-bg-warning">Scheduled: {item.phase}</span>
      </div>

      <div className="erp-card p-4">
        <div className="row g-4 align-items-center">
          <div className="col-md-8">
            <h5 className="fw-bold mb-2">Ready for {item.phase} Implementation</h5>
            <p className="text-muted mb-3">
              The backend MongoDB Mongoose model (<code>{item.collection}</code>), indexes, role-based
              access control, and sidebar navigation route for <strong>{item.label}</strong> are already
              wired. Full CRUD forms, search, filters, pagination, and business logic will be added in{' '}
              <strong>{item.phase}</strong> following the phased build plan.
            </p>
            <h6 className="fw-semibold small text-uppercase text-muted mb-2">Planned Features &amp; Fields</h6>
            <div className="d-flex flex-wrap gap-2">
              {(item.fields || []).map((f) => (
                <span key={f} className="badge text-bg-light border text-body fw-normal px-2 py-1">
                  <i className="bi bi-check2 text-success me-1" />
                  {f}
                </span>
              ))}
            </div>
          </div>
          <div className="col-md-4 text-center">
            <div className="p-4 rounded-3 border bg-body-tertiary">
              <i className={`bi ${item.icon} display-3 text-primary opacity-75`} />
              <div className="small text-muted mt-2 mb-3">Database collection ready in MongoDB</div>
              <Link to="/" className="btn btn-sm btn-erp-primary">
                <i className="bi bi-speedometer2 me-1" /> Back to Live Dashboard
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
