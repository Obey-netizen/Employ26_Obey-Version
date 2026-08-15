param(
    [string]$RemoteHost = '207.56.8.8',
    [int]$SshPort = 23421,
    [string]$RemoteUser = 'employ26-tunnel',
    [string]$LocalAddress = '127.0.0.1',
    [int]$LocalPort = 8765,
    [string]$RemoteAddress = '127.0.0.1',
    [int]$RemotePort = 28765,
    [string]$KeyFile = 'C:\ProgramData\Employ26\SSH\tunnel_ed25519',
    [string]$KnownHosts = 'C:\ProgramData\Employ26\SSH\known_hosts',
    [string]$RuntimeRoot = 'C:\ProgramData\Employ26\Runtime',
    [switch]$Foreground,
    [switch]$PlanOnly
)

$ErrorActionPreference = 'Stop'
$ssh = (Get-Command ssh.exe -ErrorAction Stop).Source
$logRoot = Join-Path $RuntimeRoot 'logs'
$pidRoot = Join-Path $RuntimeRoot 'pids'
$arguments = @(
    '-NT',
    '-p', "$SshPort",
    '-o', 'IdentitiesOnly=yes',
    '-o', 'BatchMode=yes',
    '-o', 'StrictHostKeyChecking=yes',
    '-o', "UserKnownHostsFile=$KnownHosts",
    '-o', 'ExitOnForwardFailure=yes',
    '-o', 'ConnectTimeout=20',
    '-o', 'ServerAliveInterval=15',
    '-o', 'ServerAliveCountMax=3',
    '-i', $KeyFile,
    '-R', ('{0}:{1}:{2}:{3}' -f $RemoteAddress, $RemotePort, $LocalAddress, $LocalPort),
    "$RemoteUser@$RemoteHost"
)
$plan = [ordered]@{
    component = 'webTunnel'
    executable = $ssh
    arguments = $arguments
    remoteHost = $RemoteHost
    sshPort = $SshPort
    remoteUser = $RemoteUser
    remoteAddress = $RemoteAddress
    remotePort = $RemotePort
    localAddress = $LocalAddress
    localPort = $LocalPort
    keyFile = $KeyFile
    knownHosts = $KnownHosts
    runtimeRoot = $RuntimeRoot
    supportsForeground = $true
    stdoutLog = Join-Path $logRoot 'webtunnel.out.log'
    stderrLog = Join-Path $logRoot 'webtunnel.err.log'
    pidFile = Join-Path $pidRoot 'webtunnel.pid'
}

if ($PlanOnly) {
    $plan | ConvertTo-Json -Depth 5
    exit 0
}

if ($RemoteHost -ne '207.56.8.8' -or $SshPort -ne 23421 -or $RemoteUser -ne 'employ26-tunnel') { throw 'Unexpected tunnel destination.' }
if ($LocalAddress -ne '127.0.0.1' -or $LocalPort -ne 8765 -or $RemoteAddress -ne '127.0.0.1' -or $RemotePort -ne 28765) { throw 'Unexpected tunnel endpoint.' }
if (-not (Test-Path -LiteralPath $KeyFile -PathType Leaf)) { throw "Missing tunnel key: $KeyFile" }
if (-not (Test-Path -LiteralPath $KnownHosts -PathType Leaf)) { throw "Missing known_hosts: $KnownHosts" }
New-Item -ItemType Directory -Path $logRoot, $pidRoot -Force | Out-Null

if ($Foreground) {
    $PID | Set-Content -LiteralPath $plan.pidFile -Encoding ascii -NoNewline
    & $ssh @arguments 1>> $plan.stdoutLog 2>> $plan.stderrLog
    exit $LASTEXITCODE
}

$process = Start-Process -FilePath $ssh -ArgumentList $arguments -WindowStyle Hidden -RedirectStandardOutput $plan.stdoutLog -RedirectStandardError $plan.stderrLog -PassThru
Start-Sleep -Seconds 5
if ($process.HasExited) { throw "Web tunnel exited early with code $($process.ExitCode)" }
$process.Id | Set-Content -LiteralPath $plan.pidFile -Encoding ascii -NoNewline
$plan + @{ processId = $process.Id } | ConvertTo-Json -Depth 5
