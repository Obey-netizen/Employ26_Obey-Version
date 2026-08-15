param(
    [string]$RuntimeRoot = 'C:\ProgramData\Employ26\Runtime',
    [ValidateRange(1, 60)]
    [int]$RequestTimeoutSeconds = 5,
    [ValidateRange(1, 65535)]
    [int]$ApiPort = 8010,
    [ValidateRange(1, 65535)]
    [int]$WebPort = 8765,
    [ValidateRange(1, 65535)]
    [int]$DatabasePort = 5432,
    [switch]$PlanOnly
)

$ErrorActionPreference = 'Stop'
$stateRoot = Join-Path $RuntimeRoot 'state'
$stateFile = Join-Path $stateRoot 'health.json'
$checkNames = @('postgresql', 'apiHealth', 'apiRegistry', 'webWorkbench', 'webRegistry', 'localListeners')
$plan = [ordered]@{
    component = 'health'
    recoveryEnabled = $false
    runtimeRoot = $RuntimeRoot
    stateFile = $stateFile
    requestTimeoutSeconds = $RequestTimeoutSeconds
    checks = $checkNames
}

if ($PlanOnly) {
    $plan | ConvertTo-Json -Depth 5
    exit 0
}

function Test-Http([string]$Uri, [string]$RequiredPattern) {
    try {
        $response = Invoke-WebRequest -UseBasicParsing -Uri $Uri -TimeoutSec $RequestTimeoutSeconds
        return [ordered]@{
            healthy = ($response.StatusCode -eq 200 -and $response.Content -match $RequiredPattern)
            statusCode = [int]$response.StatusCode
            error = $null
        }
    } catch {
        return [ordered]@{ healthy = $false; statusCode = $null; error = $_.Exception.Message }
    }
}

$listeners = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object {
    $_.LocalAddress -in @('127.0.0.1', '::1') -and $_.LocalPort -in @($DatabasePort, $ApiPort, $WebPort)
})
$listenerPorts = @($listeners | Select-Object -ExpandProperty LocalPort -Unique | Sort-Object)
$requiredLocalPorts = @($ApiPort, $WebPort)
$missingLocalPorts = @($requiredLocalPorts | Where-Object { $_ -notin $listenerPorts })
$checks = [ordered]@{
    postgresql = [ordered]@{ healthy = ($DatabasePort -in $listenerPorts); address = '127.0.0.1'; port = $DatabasePort }
    apiHealth = Test-Http "http://127.0.0.1:$ApiPort/openapi.json" '"openapi"'
    apiRegistry = Test-Http "http://127.0.0.1:$ApiPort/api/research/registry" 'research-registry-2026-08-11-v2'
    webWorkbench = Test-Http "http://127.0.0.1:$WebPort/workbench" '<html|<!DOCTYPE'
    webRegistry = Test-Http "http://127.0.0.1:$WebPort/api/research/registry" 'research-registry-2026-08-11-v2'
    localListeners = [ordered]@{ healthy = ($missingLocalPorts.Count -eq 0); ports = $listenerPorts; missing = $missingLocalPorts }
}
$result = [ordered]@{
    timestamp = [DateTimeOffset]::UtcNow.ToString('o')
    healthy = (@($checks.Values | Where-Object { -not $_.healthy }).Count -eq 0)
    recoveryEnabled = $false
    checks = $checks
}
New-Item -ItemType Directory -Path $stateRoot -Force | Out-Null
$json = $result | ConvertTo-Json -Depth 8
$json | Set-Content -LiteralPath $stateFile -Encoding UTF8
$json
