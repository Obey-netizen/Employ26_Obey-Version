$ErrorActionPreference = 'Continue'
$runtimeRoot = 'D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime'

Write-Output '=== runtime files ==='
if (Test-Path -LiteralPath $runtimeRoot) {
    Get-ChildItem -LiteralPath $runtimeRoot -Force |
        Where-Object { $_.Name -match '^(web|api|db|registry|health|workbench)' } |
        Select-Object Name, Length, LastWriteTime |
        Format-Table -AutoSize
} else {
    Write-Output 'MISSING_RUNTIME_ROOT'
}

foreach ($name in @(
    'web.pid',
    'web-process.txt',
    'web-listener.txt',
    'workbench-http.txt',
    'registry-http.txt',
    'web.err.log',
    'web.out.log',
    'api-process.txt',
    'api-listener.txt',
    'health.json',
    'registry.txt',
    'db-state.txt'
)) {
    $path = Join-Path $runtimeRoot $name
    Write-Output ("=== " + $name + " ===")
    if (Test-Path -LiteralPath $path) {
        Get-Content -LiteralPath $path -Tail 100
    } else {
        Write-Output 'MISSING'
    }
}
