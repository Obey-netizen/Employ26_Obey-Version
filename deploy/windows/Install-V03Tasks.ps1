param(
    [string]$ConfigPath = (Join-Path $PSScriptRoot 'config\deployment.example.json'),
    [string]$InventoryPath,
    [switch]$PlanOnly
)

$ErrorActionPreference = 'Stop'
$modulePath = Join-Path $PSScriptRoot 'modules\Employ26.Deployment\Employ26.Deployment.psd1'
Import-Module $modulePath -Force
$config = Import-Employ26Config -Path $ConfigPath

if ($InventoryPath -and -not $PlanOnly) {
    throw 'InventoryPath is allowed only with PlanOnly.'
}

$repoRoot = $config.paths.repoRoot
$backupRoot = Join-Path $config.paths.rollbackRoot 'tasks'
$powerShell = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
$specs = @(
    [ordered]@{ name = $config.tasks.api; script = Join-Path $repoRoot 'deploy\windows\internal\Start-V03Api.ps1'; delay = 'PT15S'; kind = 'startup' },
    [ordered]@{ name = $config.tasks.web; script = Join-Path $repoRoot 'deploy\windows\internal\Start-V03Web.ps1'; delay = 'PT30S'; kind = 'startup' },
    [ordered]@{ name = $config.tasks.webTunnel; script = Join-Path $repoRoot 'deploy\windows\internal\Start-WebTunnel.ps1'; delay = 'PT45S'; kind = 'startup' },
    [ordered]@{ name = $config.tasks.health; script = Join-Path $repoRoot 'deploy\windows\internal\Test-V03Health.ps1'; delay = $null; kind = 'health' }
)

function Get-InventoryItem([string]$TaskName) {
    if ($InventoryPath) {
        $inventory = Get-Content -Raw -LiteralPath $InventoryPath | ConvertFrom-Json
        $property = $inventory.PSObject.Properties[$TaskName]
        if ($null -eq $property) { return $null }
        return $property.Value
    }

    $task = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
    if ($null -eq $task) { return $null }
    $action = @($task.Actions)[0]
    return [pscustomobject]@{
        execute = $action.Execute
        arguments = $action.Arguments
        state = "$($task.State)"
    }
}

$taskPlans = foreach ($spec in $specs) {
    $current = Get-InventoryItem $spec.name
    $safe = $true
    $reason = 'task does not exist'
    if ($null -ne $current) {
        $expectedScriptPattern = [regex]::Escape($spec.script)
        $isPowerShell = [IO.Path]::GetFileName($current.execute) -match '^powershell(?:\.exe)?$'
        $ownsScript = $current.arguments -match $expectedScriptPattern
        $safe = ($isPowerShell -and $ownsScript)
        $reason = if ($safe) { 'existing task owner matches' } else { 'unexpected owner or action' }
    }
    $foregroundArgument = if ($spec.kind -eq 'health') { '' } else { ' -Foreground' }
    $actionArguments = "-NoProfile -ExecutionPolicy Bypass -File `"$($spec.script)`"$foregroundArgument"
    [ordered]@{
        name = $spec.name
        principal = 'SYSTEM'
        trigger = $spec.kind
        delay = $spec.delay
        actionExecutable = $powerShell
        actionScript = $spec.script
        actionArguments = $actionArguments
        currentState = if ($null -eq $current) { 'Missing' } else { $current.state }
        currentExecutable = if ($null -eq $current) { $null } else { $current.execute }
        currentArguments = if ($null -eq $current) { $null } else { $current.arguments }
        safeToApply = $safe
        reason = $reason
    }
}

$plan = [ordered]@{
    planOnly = [bool]$PlanOnly
    backupRoot = $backupRoot
    tasks = @($taskPlans)
    safeToApply = (@($taskPlans | Where-Object { -not $_.safeToApply }).Count -eq 0)
}

if ($PlanOnly) {
    $plan | ConvertTo-Json -Depth 8
    exit 0
}

if (-not $plan.safeToApply) {
    $unsafe = ($taskPlans | Where-Object { -not $_.safeToApply } | Select-Object -ExpandProperty name) -join ', '
    throw "Refusing to replace tasks with unexpected ownership: $unsafe"
}

foreach ($spec in $specs) {
    if (-not (Test-Path -LiteralPath $spec.script -PathType Leaf)) {
        throw "Task action script is missing: $($spec.script)"
    }
}

$stamp = [DateTimeOffset]::UtcNow.ToString('yyyyMMddTHHmmssZ')
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
foreach ($spec in $specs) {
    $existing = Get-ScheduledTask -TaskName $spec.name -ErrorAction SilentlyContinue
    if ($null -ne $existing) {
        $backupPath = Join-Path $backupRoot ("{0}-{1}.xml" -f $spec.name, $stamp)
        Export-ScheduledTask -TaskName $spec.name | Set-Content -LiteralPath $backupPath -Encoding Unicode
        if (-not (Test-Path -LiteralPath $backupPath -PathType Leaf)) { throw "Task backup failed: $backupPath" }
    }
}

$principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 5) -ExecutionTimeLimit ([TimeSpan]::Zero)

foreach ($spec in $specs) {
    $foregroundArgument = if ($spec.kind -eq 'health') { '' } else { ' -Foreground' }
    $arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$($spec.script)`"$foregroundArgument"
    $action = New-ScheduledTaskAction -Execute $powerShell -Argument $arguments -WorkingDirectory $repoRoot
    if ($spec.kind -eq 'health') {
        $trigger = New-ScheduledTaskTrigger -Daily -At '00:00'
        $trigger.Repetition.Interval = 'PT1M'
        $trigger.Repetition.Duration = 'P1D'
        $trigger.Repetition.StopAtDurationEnd = $false
    } else {
        $trigger = New-ScheduledTaskTrigger -AtStartup
        $trigger.Delay = $spec.delay
    }
    Register-ScheduledTask -TaskName $spec.name -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
}

$plan + @{ planOnly = $false; appliedAt = [DateTimeOffset]::UtcNow.ToString('o') } | ConvertTo-Json -Depth 8
