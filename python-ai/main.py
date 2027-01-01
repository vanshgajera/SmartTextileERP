import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from services.database import check_connection, get_db
from services.readiness import get_data_readiness
from services.ml_engine import run_all_predictions

load_dotenv()

app = FastAPI(
    title="Smart Textile ERP — AI/ML Prediction Service",
    description="Python FastAPI + Scikit-learn microservice connected to the shared MongoDB database.",
    version="2.0.0",
)

origins = [o.strip() for o in os.getenv("CORS_ORIGIN", "http://localhost:5173,http://localhost:5000").split(",")]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"service": "Smart Textile ERP AI/ML Service", "version": "2.0.0", "docs": "/docs"}


@app.get("/health")
def health():
    mongo = check_connection()
    return {"status": "online", "service": "python-ai", "mongodb": mongo}


@app.get("/api/ai/readiness")
def readiness(tenant_id: str | None = None):
    return {"success": True, "features": get_data_readiness(tenant_id)}


@app.get("/api/ai/run-all")
def run_all(tenant_id: str | None = None):
    results = run_all_predictions(tenant_id)
    return {"success": True, "results": results}


@app.get("/api/ai/stock-summary")
def stock_summary():
    db = get_db()
    materials = list(db["materials"].find({"isActive": True}, {"_id": 0, "name": 1, "category": 1, "availableStock": 1, "minimumStockAlert": 1, "unit": 1}))
    low_stock = [m for m in materials if m.get("availableStock", 0) <= m.get("minimumStockAlert", 0)]
    return {"success": True, "total_materials": len(materials), "low_stock_count": len(low_stock), "low_stock_items": low_stock}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=int(os.getenv("AI_PORT", "8000")), reload=True)
