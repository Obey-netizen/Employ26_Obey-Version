param(
    [string]$CaddyRoot = 'C:\ProgramData\Employ26\Caddy',
    [string]$ConfigRoot = 'C:\ProgramData\Employ26\Config',
    [string]$LogRoot = 'C:\ProgramData\Employ26\Logs',
    [string]$CaddyVersion = '2.11.4',
    [string]$CaddyUrl = 'https://github.com/caddyserver/caddy/releases/download/v2.11.4/caddy_2.11.4_windows_amd64.zip',
    [string]$CaddySha512 = 'cd5ccfd86a4b40732cf715890d0dca5bf3f63adefec5a7914de85adf240c60ce7e5d2791631b88ef9758e46b23bb1730e020b9c5d696889740b284ffd4788e35',
    [string]$PublicIp = '8.163.93.151',
    [int]$UpstreamPort = 28765,
    [string]$CredentialUser = 'employ26',
    [ValidateSet('staging','production')]
    [string]$AcmeEnvironment = 'staging'
)

$ErrorActionPreference = 'Stop'

if ($CaddyVersion -ne '2.11.4') { throw 'Only the approved Caddy version is allowed.' }
if ($PublicIp -notmatch '^\d{1,3}(\.\d{1,3}){3}$') { throw 'PublicIp must be an IPv4 address.' }
if ($UpstreamPort -ne 28765) { throw 'UpstreamPort must remain 28765.' }

foreach ($dir in @($CaddyRoot, $ConfigRoot, $LogRoot)) {
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
}

$downloadRoot = Join-Path $CaddyRoot 'downloads'
$versionRoot = Join-Path $CaddyRoot $CaddyVersion
$archive = Join-Path $downloadRoot "caddy_$CaddyVersion.zip"
$binary = Join-Path $versionRoot 'caddy.exe'
$configPath = Join-Path $ConfigRoot 'Caddyfile'
$hashPath = Join-Path $ConfigRoot 'basic-auth.hash'
$outLog = Join-Path $LogRoot 'caddy.out.log'
$errLog = Join-Path $LogRoot 'caddy.err.log'
New-Item -ItemType Directory -Path $downloadRoot -Force | Out-Null

if (-not (Test-Path -LiteralPath $binary -PathType Leaf)) {
    & curl.exe --fail --location --retry 3 --retry-delay 2 --output $archive $CaddyUrl
    if ($LASTEXITCODE -ne 0) { throw "Caddy download failed with exit code $LASTEXITCODE." }
    $actual = (Get-FileHash -LiteralPath $archive -Algorithm SHA512).Hash.ToLowerInvariant()
    if ($actual -ne $CaddySha512.ToLowerInvariant()) { throw "Caddy SHA-512 mismatch: $actual" }
    $extractRoot = Join-Path $CaddyRoot ("extract-" + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $extractRoot -Force | Out-Null
    Expand-Archive -LiteralPath $archive -DestinationPath $extractRoot -Force
    $extracted = Join-Path $extractRoot 'caddy.exe'
    if (-not (Test-Path -LiteralPath $extracted -PathType Leaf)) { throw 'Caddy archive did not contain caddy.exe.' }
    New-Item -ItemType Directory -Path $versionRoot -Force | Out-Null
    Copy-Item -LiteralPath $extracted -Destination $binary -Force
}

$versionOutput = (& $binary version 2>&1 | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $versionOutput -notmatch 'v?2\.11\.4') { throw "Unexpected Caddy version: $versionOutput" }

if (-not (Test-Path -LiteralPath $hashPath -PathType Leaf)) {
    $securePassword = Read-Host "Enter the public Basic Auth password for $CredentialUser" -AsSecureString
    $passwordPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    try {
        $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPtr)
        $psi = New-Object System.Diagnostics.ProcessStartInfo
        $psi.FileName = $binary
        $psi.UseShellExecute = $false
        $psi.CreateNoWindow = $true
        $psi.RedirectStandardInput = $true
        $psi.RedirectStandardOutput = $true
        $psi.RedirectStandardError = $true
        $psi.Arguments = 'hash-password --algorithm bcrypt'
        $hashProcess = New-Object System.Diagnostics.Process
        $hashProcess.StartInfo = $psi
        [void]$hashProcess.Start()
        $hashProcess.StandardInput.WriteLine($plainPassword)
        $hashProcess.StandardInput.Close()
        $hash = $hashProcess.StandardOutput.ReadToEnd().Trim()
        $hashError = $hashProcess.StandardError.ReadToEnd()
        $hashProcess.WaitForExit()
        if ($hashProcess.ExitCode -ne 0 -or $hash -notmatch '^\$2[aby]?\$') { throw "Caddy password hashing failed: $hashError" }
    } finally {
        if ($passwordPtr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPtr) }
        $plainPassword = $null
        $securePassword = $null
    }
    Set-Content -LiteralPath $hashPath -Value $hash -Encoding ascii -NoNewline
}

$hash = (Get-Content -LiteralPath $hashPath -Raw).Trim()
if ($hash -notmatch '^\$2[aby]?\$') { throw 'basic-auth.hash is not a BCrypt hash.' }

$acmeBlock = if ($AcmeEnvironment -eq 'staging') { "    acme_ca https://acme-staging-v02.api.letsencrypt.org/directory`n" } else { '' }
$caddyfile = @"
{
$acmeBlock}

https://$PublicIp {
    tls {
        issuer acme {
            profile shortlived
        }
    }
    encode gzip
    basic_auth {
        $CredentialUser $hash
    }
    header {
        X-Content-Type-Options nosniff
        X-Frame-Options DENY
        Referrer-Policy no-referrer
        X-Robots-Tag noindex, nofollow
    }
    reverse_proxy 127.0.0.1:$UpstreamPort
}
"@

$stagedConfig = "$configPath.$([guid]::NewGuid().ToString('N')).tmp"
Set-Content -LiteralPath $stagedConfig -Value $caddyfile -Encoding utf8
& $binary validate --config $stagedConfig --adapter caddyfile
if ($LASTEXITCODE -ne 0) { throw 'Caddy configuration validation failed.' }
Move-Item -LiteralPath $stagedConfig -Destination $configPath -Force

$existing = Get-Process -Name caddy -ErrorAction SilentlyContinue
if ($existing) { throw 'A Caddy process already exists; refusing to stop an unknown owner.' }
$proc = Start-Process -FilePath $binary -ArgumentList @('run','--config',$configPath,'--adapter','caddyfile','--resume=false') -WorkingDirectory $CaddyRoot -WindowStyle Hidden -RedirectStandardOutput $outLog -RedirectStandardError $errLog -PassThru
Start-Sleep -Seconds 5
if ($proc.HasExited) { throw "Caddy exited early with code $($proc.ExitCode). See $errLog" }

Write-Output "CADDY_PID=$($proc.Id)"
Write-Output "CADDY_CONFIG=$configPath"
Write-Output "CADDY_OUT_LOG=$outLog"
Write-Output "CADDY_ERR_LOG=$errLog"
