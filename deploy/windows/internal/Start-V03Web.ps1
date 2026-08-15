param(
    [string]$RepoRoot = 'D:\PythonProjects\EmployDashboard-research-workbench-v0.3',
    [string]$RuntimeRoot = 'C:\ProgramData\Employ26\Runtime',
    [int]$Port = 8765,
    [switch]$Foreground,
    [switch]$PlanOnly
)

$ErrorActionPreference = 'Stop'
$address = '127.0.0.1'
$apiOrigin = 'http://127.0.0.1:8010'
$deploymentMode = 'protected-public-ip'
$frontendRoot = Join-Path $RepoRoot 'frontend'
$node = (Get-Command node.exe -ErrorAction Stop).Source
$next = Join-Path $frontendRoot 'node_modules\next\dist\bin\next'
$logRoot = Join-Path $RuntimeRoot 'logs'
$pidRoot = Join-Path $RuntimeRoot 'pids'
$arguments = @($next, 'start', '-H', $address, '-p', "$Port")
$plan = [ordered]@{
    component = 'web'
    executable = $node
    arguments = $arguments
    workingDirectory = $frontendRoot
    address = $address
    port = $Port
    apiOrigin = $apiOrigin
    deploymentMode = $deploymentMode
    runtimeRoot = $RuntimeRoot
    supportsForeground = $true
    stdoutLog = Join-Path $logRoot 'v03-web.out.log'
    stderrLog = Join-Path $logRoot 'v03-web.err.log'
    pidFile = Join-Path $pidRoot 'v03-web.pid'
}

if ($PlanOnly) {
    $plan | ConvertTo-Json -Depth 5
    exit 0
}

if ($Port -ne 8765) { throw 'v0.3 Web port must remain 8765.' }
if (-not (Test-Path -LiteralPath (Join-Path $frontendRoot '.next\BUILD_ID') -PathType Leaf)) { throw 'v0.3 frontend production build is missing.' }
New-Item -ItemType Directory -Path $logRoot, $pidRoot -Force | Out-Null

$env:PORT = "$Port"
$env:HOSTNAME = $address
$env:DASHBOARD_API_ORIGIN = $apiOrigin
$env:NEXT_PUBLIC_EMPLOY26_DEPLOYMENT_MODE = $deploymentMode

if ($Foreground) {
    $PID | Set-Content -LiteralPath $plan.pidFile -Encoding ascii -NoNewline
    Push-Location $frontendRoot
    try {
        & $node @arguments 1>> $plan.stdoutLog 2>> $plan.stderrLog
        $childExitCode = $LASTEXITCODE
    }
    finally {
        Pop-Location
    }
    exit $childExitCode
}

$process = Start-Process -FilePath $node -ArgumentList $arguments -WorkingDirectory $frontendRoot -WindowStyle Hidden -RedirectStandardOutput $plan.stdoutLog -RedirectStandardError $plan.stderrLog -PassThru
Start-Sleep -Seconds 5
if ($process.HasExited) { throw "v0.3 Web exited early: $($process.ExitCode)" }
$process.Id | Set-Content -LiteralPath $plan.pidFile -Encoding ascii -NoNewline
$plan + @{ processId = $process.Id } | ConvertTo-Json -Depth 5
