$ErrorActionPreference = 'Continue'

Write-Output '=== business tasks matching tunnel/reverse/employ26 ==='
$tasks = Get-ScheduledTask |
    Where-Object { $_.TaskName -like 'Employ26*' -or $_.TaskName -like '*Reverse*' -or $_.TaskName -like '*Tunnel*' -or $_.TaskName -like '*TargetB*' }
$tasks | Select-Object TaskName, TaskPath, State | Format-Table -AutoSize

foreach ($task in $tasks) {
    Write-Output ("=== task detail: " + $task.TaskName + " ===")
    $task.Actions | Format-List *
    $task.Triggers | Format-List *
    $task.Principal | Format-List *
}

Write-Output '=== ssh/key candidate files ==='
foreach ($root in @(
    'D:\PythonProjects',
    'D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime',
    'C:\ProgramData\ssh',
    'C:\Users\emcyj\.ssh'
)) {
    Write-Output ("--- " + $root + " ---")
    if (Test-Path -LiteralPath $root) {
        Get-ChildItem -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -match 'ssh|key|id_|authorized|known_hosts|tunnel|reverse' } |
            Select-Object FullName, Length, LastWriteTime |
            Format-Table -AutoSize
    } else {
        Write-Output 'MISSING'
    }
}
