$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'TestHarness.ps1')

$internal=Join-Path $PSScriptRoot '..\internal'

function Get-Plan([string]$ScriptName) {
  $script=Join-Path $internal $ScriptName
  $command=Get-Command -Name $script -ErrorAction Stop
  if(-not $command.Parameters.ContainsKey('PlanOnly')){
    throw "$ScriptName does not expose the required side-effect-free PlanOnly interface"
  }
  $json=& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $script -PlanOnly
  if($LASTEXITCODE -ne 0){throw "$ScriptName plan failed with exit $LASTEXITCODE"}
  return ($json | Out-String | ConvertFrom-Json)
}

Describe 'Employ26 local deployment script behavior' {
 It 'plans the API on loopback with ProgramData runtime state' {
  $plan=Get-Plan 'Start-V03Api.ps1'
  Assert-Equal $plan.component 'api'
  Assert-Equal $plan.address '127.0.0.1'
  Assert-Equal ([int]$plan.port) 8010
  Assert-Equal $plan.runtimeRoot 'C:\ProgramData\Employ26\Runtime'
  Assert-Equal $plan.workingDirectory 'D:\PythonProjects\EmployDashboard-research-workbench-v0.3\backend'
  Assert-Match ($plan.arguments -join ' ') '--host 127\.0\.0\.1 --port 8010'
  Assert-Match $plan.pidFile '^C:\\ProgramData\\Employ26\\Runtime\\pids\\v03-api\.pid$'
 }

 It 'plans the Web on loopback with the v0.3 API build origin' {
  $plan=Get-Plan 'Start-V03Web.ps1'
  Assert-Equal $plan.component 'web'
  Assert-Equal $plan.address '127.0.0.1'
  Assert-Equal ([int]$plan.port) 8765
  Assert-Equal $plan.apiOrigin 'http://127.0.0.1:8010'
  Assert-Equal $plan.deploymentMode 'protected-public-ip'
  Assert-Equal $plan.runtimeRoot 'C:\ProgramData\Employ26\Runtime'
  Assert-Match ($plan.arguments -join ' ') 'start -H 127\.0\.0\.1 -p 8765'
  Assert-Match $plan.pidFile '^C:\\ProgramData\\Employ26\\Runtime\\pids\\v03-web\.pid$'
 }

 It 'plans the restricted reverse tunnel to the new VPS' {
  $plan=Get-Plan 'Start-WebTunnel.ps1'
  Assert-Equal $plan.component 'webTunnel'
  Assert-Equal $plan.remoteHost '207.56.8.8'
  Assert-Equal ([int]$plan.sshPort) 23421
  Assert-Equal $plan.remoteUser 'employ26-tunnel'
  Assert-Equal $plan.remoteAddress '127.0.0.1'
  Assert-Equal ([int]$plan.remotePort) 28765
  Assert-Equal $plan.localAddress '127.0.0.1'
  Assert-Equal ([int]$plan.localPort) 8765
  Assert-Equal $plan.keyFile 'C:\ProgramData\Employ26\SSH\tunnel_ed25519'
  Assert-Equal $plan.knownHosts 'C:\ProgramData\Employ26\SSH\known_hosts'
  $args=$plan.arguments -join ' '
  Assert-Match $args '-p 23421'
  Assert-Match $args 'BatchMode=yes'
  Assert-Match $args 'StrictHostKeyChecking=yes'
  Assert-Match $args 'ExitOnForwardFailure=yes'
  Assert-Match $args '-R 127\.0\.0\.1:28765:127\.0\.0\.1:8765'
 }

 It 'plans read-only health checks without recovery side effects' {
  $plan=Get-Plan 'Test-V03Health.ps1'
  Assert-Equal $plan.component 'health'
  Assert-False $plan.recoveryEnabled
  Assert-Equal $plan.stateFile 'C:\ProgramData\Employ26\Runtime\state\health.json'
  Assert-Equal ($plan.checks -join ',') 'postgresql,apiHealth,apiRegistry,webWorkbench,webRegistry,localListeners'
 }

 It 'records unhealthy local services without starting recovery' {
  $script=Join-Path $internal 'Test-V03Health.ps1'
  $testRoot=Join-Path ([IO.Path]::GetTempPath()) ('Employ26HealthTest-'+[guid]::NewGuid().ToString('N'))
  try {
   $json=& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $script -RuntimeRoot $testRoot
   if($LASTEXITCODE -ne 0){throw "health execution failed with exit $LASTEXITCODE"}
   $result=$json | Out-String | ConvertFrom-Json
   Assert-False $result.healthy
   Assert-False $result.recoveryEnabled
   Assert-False $result.checks.apiHealth.healthy
   Assert-False $result.checks.webWorkbench.healthy
   $stateFile=Join-Path $testRoot 'state\health.json'
   Assert-True (Test-Path -LiteralPath $stateFile -PathType Leaf)
   $saved=Get-Content -Raw -LiteralPath $stateFile | ConvertFrom-Json
   Assert-Equal $saved.timestamp $result.timestamp
  } finally {
   if(Test-Path -LiteralPath $testRoot){Remove-Item -LiteralPath $testRoot -Recurse -Force}
  }
 }
}

Complete-TestRun
