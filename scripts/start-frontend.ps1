$env:PORT = '8765'
$p = Start-Process -FilePath node `
  -ArgumentList 'node_modules\next\dist\bin\next','start' `
  -WorkingDirectory 'D:\PythonProjects\EmployDashboard\frontend' `
  -WindowStyle Hidden `
  -PassThru `
  -RedirectStandardOutput 'D:\PythonProjects\EmployDashboard\logs\web.out.log' `
  -RedirectStandardError 'D:\PythonProjects\EmployDashboard\logs\web.err.log'
$p.Id | Out-File -Encoding ascii -FilePath 'D:\PythonProjects\EmployDashboard\logs\web.pid'
Write-Host "Frontend PID: $($p.Id)"
