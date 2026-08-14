param(
    [string]$RemoteHost = '8.163.93.151',
    [string]$RemoteUser = 'Administrator',
    [string]$LocalHost = '127.0.0.1',
    [int]$LocalPort = 8765,
    [int]$RemotePort = 28765,
    [string]$KeyFile = 'C:\ProgramData\TargetB-Tunnel\id_ed25519',
    [string]$KnownHosts = 'C:\ProgramData\TargetB-Tunnel\known_hosts',
    [string]$LogRoot = 'D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime\deployment\logs'
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $KeyFile)) {
    throw "Missing key file: $KeyFile"
}

$ssh = (Get-Command ssh.exe -ErrorAction Stop).Source
if (-not (Test-Path -LiteralPath $KnownHosts)) {
    throw "Missing known_hosts file: $KnownHosts"
}

if (-not (Test-Path -LiteralPath $LogRoot)) {
    New-Item -ItemType Directory -Path $LogRoot -Force | Out-Null
}

$outLog = Join-Path $LogRoot 'webtunnel.out.log'
$errLog = Join-Path $LogRoot 'webtunnel.err.log'
$args = @(
    '-NT',
    '-o', 'BatchMode=yes',
    '-o', 'StrictHostKeyChecking=yes',
    '-o', "UserKnownHostsFile=$KnownHosts",
    '-o', 'ExitOnForwardFailure=yes',
    '-o', 'ConnectTimeout=20',
    '-o', 'ServerAliveInterval=15',
    '-o', 'ServerAliveCountMax=3',
    '-i', $KeyFile,
    '-R', ('127.0.0.1:{0}:{1}:{2}' -f $RemotePort, $LocalHost, $LocalPort),
    "$RemoteUser@$RemoteHost"
)

$startInfo = @{
    FilePath = $ssh
    ArgumentList = $args
    WindowStyle = 'Hidden'
    RedirectStandardOutput = $outLog
    RedirectStandardError = $errLog
    PassThru = $true
}

$proc = Start-Process @startInfo
Start-Sleep -Seconds 5
if ($proc.HasExited) {
    throw "Web tunnel exited early with code $($proc.ExitCode)"
}

Write-Output "TUNNEL_PID=$($proc.Id)"
Write-Output "TUNNEL_OUT_LOG=$outLog"
Write-Output "TUNNEL_ERR_LOG=$errLog"
