$env:EMPLOYDATA_DASHBOARD_PREWARM = '0'
$p = Start-Process -FilePath 'D:\Conda\python.exe' `
  -ArgumentList '-m','uvicorn','app:app','--host','127.0.0.1','--port','8000' `
  -WorkingDirectory 'D:\PythonProjects\EmployDashboard\backend' `
  -WindowStyle Hidden `
  -PassThru `
  -RedirectStandardOutput 'D:\PythonProjects\EmployDashboard\logs\api.out.log' `
  -RedirectStandardError 'D:\PythonProjects\EmployDashboard\logs\api.err.log'
$p.Id | Out-File -Encoding ascii -FilePath 'D:\PythonProjects\EmployDashboard\logs\api.pid'
Write-Host "Backend PID: $($p.Id)"
