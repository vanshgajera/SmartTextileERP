# Smart Embroidery & Textile Management System (Web ERP)

Complete web-based Embroidery & Textile Factory Management ERP built for Indian textile and embroidery businesses using **React + Bootstrap 5**, **Node.js + Express + MongoDB**, and **Python FastAPI + Scikit-learn**.

## Quick Start

1. Ensure **MongoDB** is running (`mongodb://127.0.0.1:27017`).
2. Seed sample data (first time only):
   ```powershell
   cd backend
   npm run seed
   ```
3. Run all 3 services together:
   ```powershell
   .\start-all.ps1
   ```
   Or start individually:
   - **Backend API (:5000)**: `cd backend && npm run dev`
   - **Python AI Service (:8000)**: `cd python-ai && .\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload`
   - **Frontend Website (:5173)**: `cd frontend && npm run dev`

4. Open **http://localhost:5173** and log in with any seeded role (password: `Password@123`):
   - **Admin / Owner**: `admin@smarttextile.in`
   - **Manager**: `manager@smarttextile.in`
   - **Accountant**: `accountant@smarttextile.in`
   - **Production Manager**: `production@smarttextile.in`
   - **Worker**: `worker@smarttextile.in`

See [documentation/ARCHITECTURE.md](documentation/ARCHITECTURE.md) for the full database schema, ER diagram, RBAC matrix, and phase roadmap.
