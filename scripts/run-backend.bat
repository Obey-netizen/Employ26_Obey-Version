@echo off
setlocal
cd /d "%~dp0..\backend"
set EMPLOYDATA_DASHBOARD_PREWARM=0
set EMPLOYDATA_DASHBOARD_HOST=127.0.0.1
set EMPLOYDATA_DASHBOARD_PORT=8010
if exist "%~dp0..\.venv\Scripts\python.exe" (
  "%~dp0..\.venv\Scripts\python.exe" -m uvicorn app:app --host 127.0.0.1 --port 8010
) else (
  python -m uvicorn app:app --host 127.0.0.1 --port 8010
)
