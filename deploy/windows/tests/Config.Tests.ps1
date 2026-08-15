$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'TestHarness.ps1')
$module=Join-Path $PSScriptRoot '..\modules\Employ26.Deployment\Employ26.Deployment.psd1'
Import-Module $module -Force
$fixture=Join-Path $PSScriptRoot '..\config\deployment.example.json'
function Load-Json { Get-Content -Raw $fixture | ConvertFrom-Json }
Describe 'Employ26 deployment config contract' {
 It 'loads the valid new VPS dual-domain fixture' {
  $c=Import-Employ26Config -Path $fixture
  Assert-Equal $c.deploymentMode 'public-no-auth'
  Assert-Equal $c.database.name 'Employ26'
  Assert-Equal $c.publicServer.address '207.56.8.8'
  Assert-Equal ([int]$c.publicServer.sshPort) 23421
  Assert-Equal $c.publicServer.tunnel.address '127.0.0.1'
  Assert-Equal ([int]$c.publicServer.tunnel.port) 28765
  Assert-Equal $c.domains[0] 'xn--xkrsa875bzrciye600f.monster'
  Assert-Equal $c.domains[1] 'xn--xkrsa0ti6rf4cf98d.monster'
  Assert-Equal $c.paths.runtimeRoot 'C:\ProgramData\Employ26\Runtime'
  Assert-Equal $c.paths.sshRoot 'C:\ProgramData\Employ26\SSH'
 }
 $mutations=@(
  @{n='database'; p={param($c)$c.database.name='Other'}},
  @{n='business address';p={param($c)$c.businessServer.api.address='0.0.0.0'}},
  @{n='business port';p={param($c)$c.businessServer.api.port=9999}},
  @{n='public SSH port';p={param($c)$c.publicServer.sshPort=22}},
  @{n='public tunnel address';p={param($c)$c.publicServer.tunnel.address='0.0.0.0'}},
  @{n='unexpected domain';p={param($c)$c.domains+=@('example.com')}},
  @{n='task';p={param($c)$c.tasks.api='Other'}},
  @{n='mode';p={param($c)$c.deploymentMode='local-test'}},
  @{n='retention';p={param($c)$c.thresholds.logRetentionDays=1}},
  @{n='interval';p={param($c)$c.thresholds.healthIntervalSeconds=1}},
  @{n='recovery';p={param($c)$c.thresholds.recoveryFailures=1}},
  @{n='secret';p={param($c)$c.secretToken='x'}},
  @{n='runtime root';p={param($c)$c.paths.runtimeRoot='D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime'}},
  @{n='key containment';p={param($c)$c.paths.adminKey='C:\Temp\admin_ed25519'}}
 )
 foreach($m in $mutations){ It "rejects $($m.n) mutation" { $c=Load-Json; if($m.n -eq 'secret'){ $c | Add-Member -NotePropertyName secretToken -NotePropertyValue 'x' } else { & $m.p $c }; $tmp=[IO.Path]::GetTempFileName(); $c | ConvertTo-Json -Depth 10 | Set-Content $tmp; try { Assert-Throws { Import-Employ26Config -Path $tmp } } finally { Remove-Item $tmp -Force } } }
}
Complete-TestRun

