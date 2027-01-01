# Smart Embroidery & Textile Management System — One-Click Launcher (Windows PowerShell)
# Opens 3 separate terminal windows for Backend (:5000), Python AI (:8000), and Frontend (:5173)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting Smart Textile ERP services..." -ForegroundColor Cyan

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\backend'; Write-Host 'Starting Node.js Backend on :5000...' -ForegroundColor Green; npm run dev"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\python-ai'; Write-Host 'Starting Python FastAPI AI Service on :8000...' -ForegroundColor Yellow; .\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\frontend'; Write-Host 'Starting React Frontend on :5173...' -ForegroundColor Magenta; npm run dev"

Write-Host ""
Write-Host "Services launched:" -ForegroundColor Green
Write-Host "  Frontend Website : http://localhost:5173"
Write-Host "  Node.js API      : http://localhost:5000/api/system/health"
Write-Host "  Python AI Docs   : http://127.0.0.1:8000/docs"
