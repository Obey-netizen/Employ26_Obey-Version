$ErrorActionPreference = 'Continue'

Write-Output '=== jump basic ==='
hostname
Get-Date -Format o
(Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version, OSArchitecture | Format-List | Out-String).Trim()

Write-Output '=== jump listeners 80/443/22022/28765 ==='
Get-NetTCPConnection -State Listen |
    Where-Object { $_.LocalPort -in 80,443,22022,28765 } |
    Sort-Object LocalPort |
    Select-Object LocalAddress, LocalPort, OwningProcess |
    Format-Table -AutoSize

Write-Output '=== jump owning processes ==='
$listenerPids = @(Get-NetTCPConnection -State Listen |
    Where-Object { $_.LocalPort -in 80,443,22022,28765 } |
    Select-Object -ExpandProperty OwningProcess -Unique)
foreach ($pid in $listenerPids) {
    if ($pid) {
        Get-CimInstance Win32_Process -Filter "ProcessId=$pid" |
            Select-Object ProcessId, Name, ExecutablePath, CommandLine |
            Format-List
    }
}

Write-Output '=== Employ26 scheduled tasks ==='
Get-ScheduledTask |
    Where-Object { $_.TaskName -like 'Employ26*' -or $_.TaskName -like '*Reverse*' -or $_.TaskName -like '*Tunnel*' -or $_.TaskName -like '*Caddy*' } |
    Select-Object TaskName, TaskPath, State |
    Format-Table -AutoSize

Write-Output '=== Employ26 services ==='
Get-Service |
    Where-Object { $_.Name -like 'Employ26*' -or $_.Name -like '*Caddy*' } |
    Select-Object Name, Status, StartType |
    Format-Table -AutoSize

Write-Output '=== ProgramData Employ26 tree ==='
$root = 'C:\ProgramData\Employ26'
if (Test-Path -LiteralPath $root) {
    Get-ChildItem -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue |
        Select-Object FullName, Length, LastWriteTime |
        Format-Table -AutoSize
} else {
    Write-Output 'MISSING'
}

Write-Output '=== caddy command ==='
$cmd = Get-Command caddy -ErrorAction SilentlyContinue
if ($cmd) {
    $cmd.Source
    & $cmd.Source version
} else {
    Write-Output 'CADDY_NOT_IN_PATH'
}

$knownCaddy = 'C:\ProgramData\Employ26\Caddy\caddy.exe'
if (Test-Path -LiteralPath $knownCaddy) {
    Write-Output 'CADDY_KNOWN_PATH_EXISTS'
    Get-Item -LiteralPath $knownCaddy | Select-Object FullName, Length, LastWriteTime | Format-List
    & $knownCaddy version
} else {
    Write-Output 'CADDY_KNOWN_PATH_MISSING'
}
