"""
Phase 1 Data Readiness Service for Smart Textile ERP AI/ML Module.
Strict policy: NEVER fabricate fake predictions when historical data is insufficient.
"""
from services.database import get_db

MIN_THRESHOLDS = {
    "fabric_demand": {"collection": "materialconsumptions", "min_records": 10},
    "thread_consumption": {"collection": "productions", "min_records": 10},
    "monthly_production": {"collection": "productions", "min_records": 12},
    "wastage_analysis": {"collection": "materialconsumptions", "min_records": 8},
    "unusual_wastage": {"collection": "materialconsumptions", "min_records": 12},
    "stock_shortage": {"collection": "materials", "min_records": 1},
    "order_completion_time": {"collection": "productions", "min_records": 10},
}


def get_data_readiness(tenant_id: str | None = None) -> dict:
    db = get_db()
    report = {}
    base_filter = {"tenantId": tenant_id.upper()} if tenant_id else {}
    for model_key, cfg in MIN_THRESHOLDS.items():
        count = db[cfg["collection"]].count_documents(base_filter)
        report[model_key] = {
            "source_collection": cfg["collection"],
            "available_records": count,
            "minimum_required": cfg["min_records"],
            "ready": count >= cfg["min_records"],
            "status": "ready" if count >= cfg["min_records"] else "insufficient_data",
        }
    return report
