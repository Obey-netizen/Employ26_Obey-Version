$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'TestHarness.ps1')
$module=Join-Path $PSScriptRoot '..\modules\Employ26.Deployment\Employ26.Deployment.psd1'
Import-Module $module -Force
$fixture=Join-Path $PSScriptRoot '..\config\deployment.example.json'
function Load-Json { Get-Content -Raw $fixture | ConvertFrom-Json }
Describe 'Employ26 deployment config contract' {
 It 'loads the valid fixture' { $c=Import-Employ26Config -Path $fixture; Assert-Equal $c.database.name 'Employ26' }
 $mutations=@(
  @{n='database'; p={param($c)$c.database.name='Other'}}, @{n='addresses';p={param($c)$c.businessServer.api.address='0.0.0.0'}}, @{n='ports';p={param($c)$c.businessServer.api.port=9999}}, @{n='task';p={param($c)$c.tasks.api='Other'}}, @{n='mode';p={param($c)$c.deploymentMode='local-test'}}, @{n='retention';p={param($c)$c.thresholds.logRetentionDays=1}}, @{n='interval';p={param($c)$c.thresholds.healthIntervalSeconds=1}}, @{n='recovery';p={param($c)$c.thresholds.recoveryFailures=1}}, @{n='secret';p={param($c)$c.secretToken='x'}}, @{n='root';p={param($c)$c.paths.runtimeRoot='C:\Temp\outside'}}, @{n='caddy';p={param($c)$c.caddy.version='2.0'}}
 )
 foreach($m in $mutations){ It "rejects $($m.n) mutation" { $c=Load-Json; if($m.n -eq 'secret'){ $c | Add-Member -NotePropertyName secretToken -NotePropertyValue 'x' } else { & $m.p $c }; $tmp=[IO.Path]::GetTempFileName(); $c | ConvertTo-Json -Depth 10 | Set-Content $tmp; try { Assert-Throws { Import-Employ26Config -Path $tmp } } finally { Remove-Item $tmp -Force } } }
}
Complete-TestRun

