# Kill old processes and update scheduled tasks to new paths
$ErrorActionPreference = 'Continue'

Write-Host "Stopping old processes..."
Get-NetTCPConnection -LocalPort 8000,8765 -ErrorAction SilentlyContinue | ForEach-Object {
    Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue
    Write-Host "Stopped PID $($_.OwningProcess) on port $($_.LocalPort)"
}
Start-Sleep 2

Write-Host "Deleting old scheduled tasks..."
schtasks /delete /tn 'Employ26-Backend' /f 2>&1
schtasks /delete /tn 'Employ26-Frontend' /f 2>&1
schtasks /delete /tn 'Employ26-CacheWarm' /f 2>&1

Write-Host "Creating new scheduled tasks..."
schtasks /create /tn 'Employ26-Backend' /tr "D:\Conda\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8000" /sc ONSTART /rl HIGHEST /f
schtasks /create /tn 'Employ26-Frontend' /tr "powershell -NoProfile -File D:\PythonProjects\EmployDashboard\scripts\start-frontend.ps1" /sc ONSTART /rl HIGHEST /f
schtasks /create /tn 'Employ26-CacheWarm' /tr 'D:\PythonProjects\EmployDashboard\scripts\warm-cache.bat' /sc DAILY /st 03:00 /rl HIGHEST /f

Write-Host "Starting services..."
$env:EMPLOYDATA_DASHBOARD_PREWARM = '0'
# Backend
$p1 = Start-Process -FilePath 'D:\Conda\python.exe' `
  -ArgumentList '-m','uvicorn','app:app','--host','127.0.0.1','--port','8000' `
  -WorkingDirectory 'D:\PythonProjects\EmployDashboard\backend' `
  -WindowStyle Hidden -PassThru
$p1.Id | Out-File -Encoding ascii -FilePath 'D:\PythonProjects\EmployDashboard\logs\api.pid'
Write-Host "Backend PID: $($p1.Id)"

Start-Sleep 3

# Frontend
$env:PORT = '8765'
$p2 = Start-Process -FilePath node `
  -ArgumentList 'node_modules\next\dist\bin\next','start' `
  -WorkingDirectory 'D:\PythonProjects\EmployDashboard\frontend' `
  -WindowStyle Hidden -PassThru
$p2.Id | Out-File -Encoding ascii -FilePath 'D:\PythonProjects\EmployDashboard\logs\web.pid'
Write-Host "Frontend PID: $($p2.Id)"

Write-Host "Migration complete."
