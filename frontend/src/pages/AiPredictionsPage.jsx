import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { useLang } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';

const LABELS = {
  stock_shortage: 'Stock Shortage Prediction',
  fabric_demand: 'Fabric Demand Prediction',
  thread_consumption: 'Thread Consumption Prediction',
  monthly_production: 'Monthly Production Prediction',
  wastage_analysis: 'Material Wastage Analysis',
  unusual_wastage: 'Unusual Wastage Detection',
  order_completion_time: 'Order Completion Time Estimator',
};

export default function AiPredictionsPage() {
  const { t } = useLang();
  const { showToast } = useToast();
  const [readiness, setReadiness] = useState({});
  const [results, setResults] = useState([]);
  const [running, setRunning] = useState(false);

  const loadReadiness = async () => {
    try {
      const { data } = await api.get('/ai/readiness');
      setReadiness(data.data?.features || {});
    } catch {
      showToast('Python AI service offline', 'warning');
    }
  };

  useEffect(() => { loadReadiness(); }, []);

  const handleRun = async () => {
    setRunning(true);
    try {
      const { data } = await api.post('/ai/run');
      setResults(data.data || []);
      showToast('AI/ML models executed & saved to MongoDB!', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'AI run failed', 'danger');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h4 className="fw-bold mb-0"><i className="bi bi-stars text-warning me-2" />{t('menu.ai_predictions')}</h4>
          <small className="text-muted">Scikit-learn + Pandas + MongoDB — No fake predictions when training data is insufficient.</small>
        </div>
        <button className="btn btn-sm btn-erp-primary" disabled={running} onClick={handleRun}>
          <i className={`bi ${running ? 'bi-hourglass-split' : 'bi-play-fill'} me-1`} />
          {running ? t('common.loading') : t('modules.runAiModels')}
        </button>
      </div>

      {/* Readiness Grid */}
      <div className="row g-3 mb-4">
        {Object.entries(readiness).map(([key, cfg]) => (
          <div className="col-md-6 col-xl-4" key={key}>
            <div className="erp-card p-3 h-100">
              <div className="d-flex justify-content-between align-items-start mb-2">
                <div className="fw-bold small">{LABELS[key] || key}</div>
                <span className={`badge ${cfg.ready ? 'text-bg-success' : 'text-bg-warning'}`}>
                  {cfg.ready ? t('modules.ready') : t('modules.insufficientData')}
                </span>
              </div>
              <div className="small text-muted">
                Collection: <code>{cfg.source_collection}</code>
              </div>
              <div className="progress mt-2" style={{ height: 6 }}>
                <div className={`progress-bar ${cfg.ready ? 'bg-success' : 'bg-warning'}`} style={{ width: `${Math.min(100, (cfg.available_records / cfg.minimum_required) * 100)}%` }} />
              </div>
              <div className="small mt-1">{cfg.available_records} / {cfg.minimum_required} records</div>
            </div>
          </div>
        ))}
      </div>

      {/* Prediction Results */}
      {results.length > 0 && (
        <div className="row g-3">
          {results.map((r) => (
            <div className="col-md-6" key={r.type}>
              <div className="erp-card p-3 h-100">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <h6 className="fw-bold mb-0">{LABELS[r.type] || r.type}</h6>
                  <span className={`badge ${r.status === 'ok' ? 'text-bg-success' : 'text-bg-secondary'}`}>{r.status}</span>
                </div>
                <div className="small text-primary fw-semibold mb-1">{r.summary}</div>
                <div className="small text-muted mb-2">{r.explanation}</div>
                {r.model_used !== 'none' && <div className="badge text-bg-light border text-body small mb-2">Model: {r.model_used}</div>}
                {Array.isArray(r.forecast) && r.forecast.length > 0 && (
                  <pre className="small bg-body-tertiary p-2 rounded mb-0" style={{ maxHeight: 160, overflow: 'auto' }}>{JSON.stringify(r.forecast, null, 2)}</pre>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
