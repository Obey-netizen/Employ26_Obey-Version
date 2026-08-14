$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$backendRoot = Join-Path $repoRoot 'backend'
$runtimeRoot = Join-Path $repoRoot '.runtime'
$python = Join-Path $repoRoot '.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $python)) { $python = (Get-Command python.exe -ErrorAction Stop).Source }
if (-not (Test-Path -LiteralPath (Join-Path $backendRoot 'app.py'))) { throw 'backend/app.py is missing.' }
New-Item -ItemType Directory -Path (Join-Path $runtimeRoot 'logs') -Force | Out-Null
$env:EMPLOYDATA_DASHBOARD_PREWARM = '0'
$env:EMPLOYDATA_DASHBOARD_HOST = '127.0.0.1'
$env:EMPLOYDATA_DASHBOARD_PORT = '8010'
$p = Start-Process -FilePath $python `
  -ArgumentList '-m','uvicorn','app:app','--host','127.0.0.1','--port','8010' `
  -WorkingDirectory $backendRoot `
  -WindowStyle Hidden `
  -PassThru `
  -RedirectStandardOutput (Join-Path $runtimeRoot 'logs\api.out.log') `
  -RedirectStandardError (Join-Path $runtimeRoot 'logs\api.err.log')
$p.Id | Out-File -Encoding ascii -FilePath (Join-Path $runtimeRoot 'api.pid')
Write-Host "Backend PID: $($p.Id)"
