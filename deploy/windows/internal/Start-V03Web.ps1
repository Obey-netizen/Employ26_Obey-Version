param(
    [string]$RepoRoot = 'D:\PythonProjects\EmployDashboard-research-workbench-v0.3',
    [string]$RuntimeRoot = 'D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime',
    [int]$Port = 8765
)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath (Join-Path $RepoRoot 'frontend\.next\BUILD_ID'))) { throw 'v0.3 frontend production build is missing.' }
if ($Port -ne 8765) { throw 'v0.3 Web port must remain 8765.' }
$node = (Get-Command node.exe -ErrorAction Stop).Source
$logRoot = Join-Path $RuntimeRoot 'deployment\logs'
New-Item -ItemType Directory -Path $logRoot -Force | Out-Null
$env:PORT = '8765'
$env:HOSTNAME = '127.0.0.1'
$env:DASHBOARD_API_ORIGIN = 'http://127.0.0.1:8010'
$env:NEXT_PUBLIC_EMPLOY26_DEPLOYMENT_MODE = 'protected-public-ip'
$outLog = Join-Path $logRoot 'v03-web.out.log'
$errLog = Join-Path $logRoot 'v03-web.err.log'
$pidFile = Join-Path $RuntimeRoot 'deployment\v03-web.pid'
$next = Join-Path $RepoRoot 'frontend\node_modules\next\dist\bin\next'
$p = Start-Process -FilePath $node -ArgumentList @($next,'start','-H','127.0.0.1','-p','8765') -WorkingDirectory (Join-Path $RepoRoot 'frontend') -WindowStyle Hidden -RedirectStandardOutput $outLog -RedirectStandardError $errLog -PassThru
$p.Id | Set-Content -LiteralPath $pidFile -Encoding ascii -NoNewline
Start-Sleep -Seconds 5
if ($p.HasExited) { throw "v0.3 Web exited early: $($p.ExitCode)" }
Write-Output "V03_WEB_PID=$($p.Id)"
