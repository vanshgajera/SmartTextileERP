# Docker, Redis & Nginx Deployment Guide

## Architecture
- **Nginx (`erp-nginx`, port `8080`)**: Serves the compiled React production bundle (`dist/`) and reverse-proxies:
  - `/api/` → Node.js Backend (`backend:5000`)
  - `/uploads/` → Uploaded logos, designs, and documents (`backend:5000`)
  - `/ai/` → Python FastAPI AI/ML Service (`python-ai:8000`, Swagger UI at `http://localhost:8080/ai/docs`)
- **Redis (`erp-redis`, port `6379`)**: Caches heavy MongoDB Dashboard aggregations (`X-Cache: HIT/MISS`, 30s TTL) with graceful fallback when running locally without Redis.
- **MongoDB (`erp-mongo`, host port `27018`)**: Persistent named volume `mongo_data` (mapped to `27018` to avoid conflict with any local MongoDB on `27017`).
- **Node.js Backend (`erp-backend`)**: Connects to MongoDB, Redis, and Python FastAPI on the internal `erp-net` bridge network.
- **Python FastAPI AI (`erp-python-ai`)**: Runs Scikit-learn/Pandas prediction engine connected to the shared MongoDB container.

## Commands

Start the entire stack with one command:
```powershell
cd e:\Embrodary_machine_software\SmartTextileERP
docker compose up --build -d
```

Seed sample data into the Docker MongoDB container (first time only):
```powershell
docker compose exec backend npm run seed
```

Check running containers & health:
```powershell
docker compose ps
Invoke-RestMethod http://localhost:8080/api/system/health
```

Stop all containers (keeps data volumes safe):
```powershell
docker compose down
```

Open in browser:
- **Website (via Nginx):** http://localhost:8080
- **API Health:** http://localhost:8080/api/system/health
- **Python AI Docs:** http://localhost:8080/ai/docs
