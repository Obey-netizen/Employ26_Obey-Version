<#
.SYNOPSIS
Collects redacted, read-only OBEY endpoint timing evidence.

.DESCRIPTION
This collector deliberately has no default network target.  A caller must give
both an HTTPS target and an exact approved-target allowlist entry.  It performs
only GET requests and writes a local JSON evidence record; it never deploys,
restarts, or modifies the target.
#>
[CmdletBinding()]
param(
    [uri]$Target,
    [string[]]$ApprovedTarget = @(),
    [ValidateRange(1, 60)]
    [int]$RequestTimeoutSeconds = 15,
    [string]$EvidenceDirectory = '',
    [switch]$PlanOnly
)

$ErrorActionPreference = 'Stop'
$scriptDirectory = Split-Path -Parent $MyInvocation.MyCommand.Path
if ([string]::IsNullOrWhiteSpace($EvidenceDirectory)) {
    $EvidenceDirectory = Join-Path $scriptDirectory 'evidence'
}
$paths = @('/openapi.json', '/api/health', '/api/research/registry')
$plan = [ordered]@{
    component = 'obey-load-evidence'
    requiresExplicitTarget = $true
    requiresApprovedTarget = $true
    requiresHttps = $true
    methods = @('GET')
    paths = $paths
    writesTarget = $false
    redactsResponseHeaders = $true
}

if ($PlanOnly) {
    $plan | ConvertTo-Json -Depth 5
    exit 0
}

if ($null -eq $Target) {
    throw 'Target is required; no default network target is permitted.'
}
if ($Target.Scheme -ne 'https') {
    throw 'Target must use HTTPS.'
}

$targetBase = $Target.GetLeftPart([System.UriPartial]::Authority).TrimEnd('/')
$approvedBases = @($ApprovedTarget | ForEach-Object {
    try {
        $candidate = [uri]$_
        if ($candidate.Scheme -eq 'https') { $candidate.GetLeftPart([System.UriPartial]::Authority).TrimEnd('/') }
    } catch {
        $null
    }
} | Where-Object { $_ })
if ($targetBase -notin $approvedBases) {
    throw 'Target is not in the explicit approved HTTPS target allowlist.'
}

function Get-RedactedHeaders([object]$Headers) {
    $result = [ordered]@{}
    foreach ($name in $Headers.Keys) {
        $result[$name] = if ($name -match '(?i)authorization|cookie|token|secret|key') { '[REDACTED]' } else { [string]$Headers[$name] }
    }
    return $result
}

$records = foreach ($path in $paths) {
    $uri = "$targetBase$path"
    $started = [System.Diagnostics.Stopwatch]::StartNew()
    try {
        $response = Invoke-WebRequest -UseBasicParsing -Method 'GET' -Uri $uri -TimeoutSec $RequestTimeoutSeconds
        $started.Stop()
        [ordered]@{
            path = $path
            method = 'GET'
            statusCode = [int]$response.StatusCode
            elapsedMilliseconds = [int]$started.ElapsedMilliseconds
            responseHeaders = Get-RedactedHeaders $response.Headers
            error = $null
        }
    } catch {
        $started.Stop()
        [ordered]@{
            path = $path
            method = 'GET'
            statusCode = $null
            elapsedMilliseconds = [int]$started.ElapsedMilliseconds
            responseHeaders = @{}
            error = $_.Exception.Message
        }
    }
}

New-Item -ItemType Directory -Path $EvidenceDirectory -Force | Out-Null
$evidence = [ordered]@{
    collectedAt = [DateTimeOffset]::UtcNow.ToString('o')
    target = $targetBase
    methods = @('GET')
    writesTarget = $false
    records = @($records)
}
$fileName = 'obey-load-evidence-' + [DateTimeOffset]::UtcNow.ToString('yyyyMMddTHHmmssZ') + '.json'
$outputPath = Join-Path $EvidenceDirectory $fileName
$evidence | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $outputPath -Encoding UTF8
[ordered]@{ evidencePath = $outputPath; records = @($records) } | ConvertTo-Json -Depth 8
