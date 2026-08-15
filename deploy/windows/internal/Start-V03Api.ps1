param(
    [string]$RepoRoot = 'D:\PythonProjects\EmployDashboard-research-workbench-v0.3',
    [string]$RuntimeRoot = 'C:\ProgramData\Employ26\Runtime',
    [string]$PythonPath = 'D:\Conda\python.exe',
    [int]$Port = 8010,
    [switch]$Foreground,
    [switch]$PlanOnly
)

$ErrorActionPreference = 'Stop'
$address = '127.0.0.1'
$backendRoot = Join-Path $RepoRoot 'backend'
$python = $PythonPath
$logRoot = Join-Path $RuntimeRoot 'logs'
$pidRoot = Join-Path $RuntimeRoot 'pids'
$wrapperLog = Join-Path $logRoot 'v03-api-wrapper.err.log'
trap {
    New-Item -ItemType Directory -Path $logRoot -Force | Out-Null
    ("[{0}] {1}" -f [DateTimeOffset]::UtcNow.ToString('o'), ($_ | Out-String).Trim()) | Add-Content -LiteralPath $wrapperLog -Encoding utf8
    exit 1
}
$arguments = @('-m', 'uvicorn', 'app:app', '--host', $address, '--port', "$Port")
$plan = [ordered]@{
    component = 'api'
    executable = $python
    arguments = $arguments
    workingDirectory = $backendRoot
    address = $address
    port = $Port
    runtimeRoot = $RuntimeRoot
    supportsForeground = $true
    stdoutLog = Join-Path $logRoot 'v03-api.out.log'
    stderrLog = Join-Path $logRoot 'v03-api.err.log'
    wrapperLog = $wrapperLog
    pidFile = Join-Path $pidRoot 'v03-api.pid'
}

if ($PlanOnly) {
    $plan | ConvertTo-Json -Depth 5
    exit 0
}

if ($Port -ne 8010) { throw 'v0.3 API port must remain 8010.' }
if (-not (Test-Path -LiteralPath $python -PathType Leaf)) { throw "Python executable is missing: $python" }
if (-not (Test-Path -LiteralPath (Join-Path $backendRoot 'run.py') -PathType Leaf)) { throw 'v0.3 backend is missing.' }
New-Item -ItemType Directory -Path $logRoot, $pidRoot -Force | Out-Null

$env:EMPLOYDATA_DASHBOARD_HOST = $address
$env:EMPLOYDATA_DASHBOARD_PORT = "$Port"
$env:EMPLOYDATA_DASHBOARD_PREWARM = '0'
$env:EMPLOYDATA_PG_HOST = '127.0.0.1'
$env:EMPLOYDATA_PG_PORT = '5432'
$env:EMPLOYDATA_PG_DBNAME = 'Employ26'
$env:EMPLOYDATA_PG_USER = 'postgres'
$env:EMPLOYDATA_PG_PASSWORD = ''

if ($Foreground) {
    $PID | Set-Content -LiteralPath $plan.pidFile -Encoding ascii -NoNewline
    $originalErrorActionPreference = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    Push-Location $backendRoot
    try {
        & $python @arguments 1>> $plan.stdoutLog 2>> $plan.stderrLog
        $childExitCode = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $originalErrorActionPreference
        Pop-Location
    }
    exit $childExitCode
}

$process = Start-Process -FilePath $python -ArgumentList $arguments -WorkingDirectory $backendRoot -WindowStyle Hidden -RedirectStandardOutput $plan.stdoutLog -RedirectStandardError $plan.stderrLog -PassThru
Start-Sleep -Seconds 5
if ($process.HasExited) { throw "v0.3 API exited early: $($process.ExitCode)" }
$process.Id | Set-Content -LiteralPath $plan.pidFile -Encoding ascii -NoNewline
$plan + @{ processId = $process.Id } | ConvertTo-Json -Depth 5
