param(
    [string]$RepoRoot = 'D:\PythonProjects\EmployDashboard-research-workbench-v0.3',
    [string]$RuntimeRoot = 'D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime',
    [int]$Port = 8010
)

$ErrorActionPreference = 'Stop'
$python = (Get-Command python.exe -ErrorAction Stop).Source
if (-not (Test-Path -LiteralPath (Join-Path $RepoRoot 'backend\run.py'))) { throw 'v0.3 backend is missing.' }
if ($Port -ne 8010) { throw 'v0.3 API port must remain 8010.' }
$logRoot = Join-Path $RuntimeRoot 'deployment\logs'
New-Item -ItemType Directory -Path $logRoot -Force | Out-Null
$env:EMPLOYDATA_DASHBOARD_HOST = '127.0.0.1'
$env:EMPLOYDATA_DASHBOARD_PORT = '8010'
$env:EMPLOYDATA_DASHBOARD_PREWARM = '0'
$env:EMPLOYDATA_PG_HOST = '127.0.0.1'
$env:EMPLOYDATA_PG_PORT = '5432'
$env:EMPLOYDATA_PG_DBNAME = 'Employ26'
$env:EMPLOYDATA_PG_USER = 'postgres'
$env:EMPLOYDATA_PG_PASSWORD = ''
$outLog = Join-Path $logRoot 'v03-api.out.log'
$errLog = Join-Path $logRoot 'v03-api.err.log'
$pidFile = Join-Path $RuntimeRoot 'deployment\v03-api.pid'
$p = Start-Process -FilePath $python -ArgumentList @('-m','uvicorn','app:app','--host','127.0.0.1','--port','8010') -WorkingDirectory (Join-Path $RepoRoot 'backend') -WindowStyle Hidden -RedirectStandardOutput $outLog -RedirectStandardError $errLog -PassThru
$p.Id | Set-Content -LiteralPath $pidFile -Encoding ascii -NoNewline
Start-Sleep -Seconds 5
if ($p.HasExited) { throw "v0.3 API exited early: $($p.ExitCode)" }
Write-Output "V03_API_PID=$($p.Id)"
