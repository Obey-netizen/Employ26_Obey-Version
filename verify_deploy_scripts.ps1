$ErrorActionPreference = 'Stop'

function Assert-Contains {
    param([string]$Path, [string[]]$Needles)
    $text = Get-Content -LiteralPath $Path -Raw
    foreach ($needle in $Needles) {
        if ($text -notlike "*$needle*") {
            throw "$Path missing: $needle"
        }
    }
}

Assert-Contains -Path (Join-Path $PSScriptRoot 'deploy\windows\jump\Setup-JumpCaddy.ps1') -Needles @(
    'basic-auth.hash',
    'hash-password',
    'reverse_proxy',
    'basic_auth',
    'shortlived',
    'AcmeEnvironment',
    'CADDY_PID='
)

Assert-Contains -Path (Join-Path $PSScriptRoot 'deploy\windows\internal\Start-WebTunnel.ps1') -Needles @(
    '-R',
    '28765',
    '8765',
    'StrictHostKeyChecking=yes',
    'UserKnownHostsFile='
)

foreach ($path in @(
    (Join-Path $PSScriptRoot 'deploy\windows\internal\Start-V03Api.ps1'),
    (Join-Path $PSScriptRoot 'deploy\windows\internal\Start-V03Web.ps1')
)) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Missing deployment script: $path" }
}

Assert-Contains -Path (Join-Path $PSScriptRoot 'deploy\windows\internal\Start-V03Api.ps1') -Needles @('Employ26','8010','EMPLOYDATA_PG_DBNAME')
Assert-Contains -Path (Join-Path $PSScriptRoot 'deploy\windows\internal\Start-V03Web.ps1') -Needles @('8765','protected-public-ip','127.0.0.1')

Write-Output 'VERIFY_OK'
