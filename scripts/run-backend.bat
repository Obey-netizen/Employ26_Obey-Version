@echo off
cd /d D:\PythonProjects\EmployDashboard\backend
set EMPLOYDATA_DASHBOARD_PREWARM=0
D:\Conda\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8000 > ..\logs\api.log 2>&1
