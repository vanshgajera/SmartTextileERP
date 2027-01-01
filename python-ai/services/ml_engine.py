"""
Real Scikit-learn + Pandas AI/ML engine for Smart Textile ERP.
Strict policy: NEVER fabricate fake predictions when historical records are insufficient.
"""
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.ensemble import IsolationForest

from services.database import get_db
from services.readiness import MIN_THRESHOLDS


def _insufficient(pred_type: str, available: int, required: int, reason: str) -> dict:
    return {
        "type": pred_type,
        "status": "insufficient_data",
        "model_used": "none",
        "data_points_used": int(available),
        "minimum_required": int(required),
        "summary": f"Need at least {required} records (currently {available}).",
        "explanation": reason,
        "metrics": {},
        "forecast": [],
        "anomalies": [],
    }


def _t_filter(tenant_id: str | None = None, extra: dict | None = None) -> dict:
    q = dict(extra or {})
    if tenant_id:
        q["tenantId"] = tenant_id.upper()
    return q


def predict_stock_shortage(tenant_id: str | None = None) -> dict:
    db = get_db()
    materials = list(db["materials"].find(_t_filter(tenant_id, {"isActive": True})))
    if not materials:
        return _insufficient("stock_shortage", 0, 1, "No active materials found in inventory.")

    alerts = []
    for m in materials:
        avail = float(m.get("availableStock", 0))
        min_alert = float(m.get("minimumStockAlert", 0))
        used = float(m.get("usedQty", 0))
        # Estimate days remaining based on historical average monthly burn (conservative)
        est_daily = max(0.01, used / 180.0) if used > 0 else 0
        days_left = round(avail / est_daily, 1) if est_daily > 0 else None
        risk = "critical" if avail <= min_alert else "warning" if (days_left is not None and days_left < 30) else "healthy"
        if risk != "healthy":
            alerts.append({
                "name": m.get("name"),
                "category": m.get("category"),
                "available": round(avail, 2),
                "min_alert": round(min_alert, 2),
                "unit": m.get("unit"),
                "estimated_days_left": days_left,
                "risk": risk,
            })

    return {
        "type": "stock_shortage",
        "status": "ok",
        "model_used": "inventory_burn_rate_analyzer",
        "data_points_used": len(materials),
        "summary": f"{len(alerts)} material(s) at shortage risk out of {len(materials)} tracked.",
        "explanation": "Evaluates real-time availableStock against minimumStockAlert and historical consumption velocity.",
        "metrics": {"total_materials": len(materials), "at_risk_count": len(alerts)},
        "forecast": alerts,
        "anomalies": [],
    }


def predict_fabric_demand(tenant_id: str | None = None) -> dict:
    db = get_db()
    req = MIN_THRESHOLDS["fabric_demand"]["min_records"]
    rows = list(db["materialconsumptions"].find(_t_filter(tenant_id)))
    if len(rows) < req:
        return _insufficient(
            "fabric_demand",
            len(rows),
            req,
            "Add more closed Fabric/Material Consumption entries so LinearRegression can forecast demand accurately.",
        )

    df = pd.DataFrame([
        {"date": r.get("issuedDate"), "used": float(r.get("actualQuantityUsed", 0))}
        for r in rows if r.get("issuedDate")
    ])
    df["month_idx"] = range(len(df))
    X = df[["month_idx"]].values
    y = df["used"].values
    model = LinearRegression().fit(X, y)
    future_idx = np.arange(len(df), len(df) + 3).reshape(-1, 1)
    preds = [max(0, round(float(p), 2)) for p in model.predict(future_idx)]

    return {
        "type": "fabric_demand",
        "status": "ok",
        "model_used": "sklearn.LinearRegression",
        "data_points_used": len(df),
        "summary": f"Next period projected demand: {preds[0]} units.",
        "explanation": "Trained on historical MaterialConsumption usage entries using Scikit-learn Linear Regression.",
        "metrics": {"r2_score": round(float(model.score(X, y)), 3), "avg_used": round(float(y.mean()), 2)},
        "forecast": [{"period": f"T+{i+1}", "predicted_usage": preds[i]} for i in range(3)],
        "anomalies": [],
    }


def predict_thread_consumption(tenant_id: str | None = None) -> dict:
    db = get_db()
    req = MIN_THRESHOLDS["thread_consumption"]["min_records"]
    rows = list(db["productions"].find(_t_filter(tenant_id, {"status": "completed"})))
    if len(rows) < req:
        return _insufficient(
            "thread_consumption",
            len(rows),
            req,
            "Record at least 10 completed production logs with threadUsed & goodPieces to train the regression model.",
        )

    df = pd.DataFrame([
        {"pieces": float(r.get("goodPieces", 0)), "thread": float(r.get("threadUsed", 0))}
        for r in rows
    ])
    X = df[["pieces"]].values
    y = df["thread"].values
    model = LinearRegression().fit(X, y)
    sample_sizes = [100, 250, 500]
    forecast = [{"pieces": s, "predicted_thread": max(0, round(float(model.predict([[s]])[0]), 2))} for s in sample_sizes]

    return {
        "type": "thread_consumption",
        "status": "ok",
        "model_used": "sklearn.LinearRegression",
        "data_points_used": len(df),
        "summary": f"Estimated {forecast[0]['predicted_thread']} units per 100 pieces.",
        "explanation": "Predicts thread requirement directly from historical goodPieces vs threadUsed logs.",
        "metrics": {"r2_score": round(float(model.score(X, y)), 3)},
        "forecast": forecast,
        "anomalies": [],
    }


def predict_monthly_production(tenant_id: str | None = None) -> dict:
    db = get_db()
    req = MIN_THRESHOLDS["monthly_production"]["min_records"]
    rows = list(db["productions"].find(_t_filter(tenant_id, {"status": "completed"})))
    if len(rows) < req:
        return _insufficient(
            "monthly_production",
            len(rows),
            req,
            "Need at least 12 completed production records to compute a reliable monthly forecast.",
        )

    df = pd.DataFrame([{"date": r.get("productionDate"), "pieces": float(r.get("goodPieces", 0))} for r in rows if r.get("productionDate")])
    df["month"] = pd.to_datetime(df["date"]).dt.to_period("M")
    monthly = df.groupby("month")["pieces"].sum().reset_index()
    X = np.arange(len(monthly)).reshape(-1, 1)
    y = monthly["pieces"].values
    model = LinearRegression().fit(X, y)
    next_3 = [max(0, round(float(p))) for p in model.predict(np.arange(len(monthly), len(monthly) + 3).reshape(-1, 1))]

    return {
        "type": "monthly_production",
        "status": "ok",
        "model_used": "sklearn.LinearRegression",
        "data_points_used": len(df),
        "summary": f"Projected next month output: {next_3[0]} pieces.",
        "explanation": "Aggregates completed production by month and extrapolates trend using Linear Regression.",
        "metrics": {"historical_months": len(monthly), "avg_monthly_pieces": round(float(y.mean()), 1)},
        "forecast": [{"period": f"Month +{i+1}", "predicted_pieces": next_3[i]} for i in range(3)],
        "anomalies": [],
    }


def analyze_wastage(tenant_id: str | None = None) -> dict:
    db = get_db()
    req = MIN_THRESHOLDS["wastage_analysis"]["min_records"]
    rows = list(db["materialconsumptions"].find(_t_filter(tenant_id, {"status": "closed"})))
    if len(rows) < req:
        return _insufficient(
            "wastage_analysis",
            len(rows),
            req,
            "Close at least 8 material consumption entries to compute reliable wastage rates.",
        )

    df = pd.DataFrame([
        {
            "issued": float(r.get("quantityIssued", 0)),
            "used": float(r.get("actualQuantityUsed", 0)),
            "waste": float(r.get("wasteQuantity", 0)),
        }
        for r in rows
    ])
    avg_rate = round(float((df["waste"].sum() / max(1, df["issued"].sum())) * 100), 2)
    return {
        "type": "wastage_analysis",
        "status": "ok",
        "model_used": "statistical_wastage_analyzer",
        "data_points_used": len(df),
        "summary": f"Average material wastage rate is {avg_rate}%.",
        "explanation": "Calculated from actual closed consumption logs: total waste / total issued.",
        "metrics": {"total_issued": round(float(df["issued"].sum()), 2), "total_waste": round(float(df["waste"].sum()), 2), "wastage_percent": avg_rate},
        "forecast": [],
        "anomalies": [],
    }


def detect_unusual_wastage(tenant_id: str | None = None) -> dict:
    db = get_db()
    req = MIN_THRESHOLDS["unusual_wastage"]["min_records"]
    rows = list(db["materialconsumptions"].find(_t_filter(tenant_id, {"status": "closed"})))
    if len(rows) < req:
        return _insufficient(
            "unusual_wastage",
            len(rows),
            req,
            "IsolationForest anomaly detection needs at least 12 closed consumption entries to avoid false alarms.",
        )

    values = np.array([[float(r.get("wasteQuantity", 0))] for r in rows])
    clf = IsolationForest(contamination=0.1, random_state=42).fit(values)
    preds = clf.predict(values)
    anomalies = [
        {"id": str(rows[i]["_id"]), "waste_qty": float(values[i][0])}
        for i in range(len(rows)) if preds[i] == -1
    ]
    return {
        "type": "unusual_wastage",
        "status": "ok",
        "model_used": "sklearn.IsolationForest",
        "data_points_used": len(rows),
        "summary": f"Detected {len(anomalies)} unusual wastage spike(s).",
        "explanation": "Uses Scikit-learn IsolationForest on closed MaterialConsumption waste quantities.",
        "metrics": {"anomaly_count": len(anomalies)},
        "forecast": [],
        "anomalies": anomalies,
    }


def estimate_order_completion(tenant_id: str | None = None) -> dict:
    db = get_db()
    req = MIN_THRESHOLDS["order_completion_time"]["min_records"]
    rows = list(db["productions"].find(_t_filter(tenant_id, {"status": "completed"})))
    if len(rows) < req:
        return _insufficient(
            "order_completion_time",
            len(rows),
            req,
            "Record at least 10 completed production shifts to estimate reliable completion speed per piece.",
        )

    df = pd.DataFrame([
        {"pieces": float(r.get("goodPieces", 0)), "minutes": float(r.get("durationMinutes", 540))}
        for r in rows if r.get("goodPieces", 0) > 0
    ])
    avg_min_per_piece = round(float(df["minutes"].sum() / max(1, df["pieces"].sum())), 2)
    return {
        "type": "order_completion_time",
        "status": "ok",
        "model_used": "throughput_estimator",
        "data_points_used": len(df),
        "summary": f"Avg production pace: {avg_min_per_piece} min/piece.",
        "explanation": "Estimates shift duration per piece from historical completed production logs.",
        "metrics": {"avg_minutes_per_piece": avg_min_per_piece},
        "forecast": [{"pieces": q, "estimated_hours": round((q * avg_min_per_piece) / 60.0, 1)} for q in [50, 100, 250, 500]],
        "anomalies": [],
    }


def run_all_predictions(tenant_id: str | None = None) -> list:
    return [
        predict_stock_shortage(tenant_id),
        predict_fabric_demand(tenant_id),
        predict_thread_consumption(tenant_id),
        predict_monthly_production(tenant_id),
        analyze_wastage(tenant_id),
        detect_unusual_wastage(tenant_id),
        estimate_order_completion(tenant_id),
    ]
