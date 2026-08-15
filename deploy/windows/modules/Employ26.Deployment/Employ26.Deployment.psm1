$ErrorActionPreference = 'Stop'
function Test-UnderRoot([string]$Path,[string]$Root) {
  try { $p=[IO.Path]::GetFullPath($Path).TrimEnd('\'); $r=[IO.Path]::GetFullPath($Root).TrimEnd('\')+'\'; return $p.StartsWith($r,[StringComparison]::OrdinalIgnoreCase) } catch { return $false }
}
function Find-Forbidden($Node) {
  if($null -eq $Node){return}
  if($Node -is [System.Management.Automation.PSCustomObject]) { foreach($p in $Node.PSObject.Properties) { if($p.Name -match '(?i)password|secret|token|cookie|authorization'){throw "Forbidden sensitive property: $($p.Name)"}; Find-Forbidden $p.Value } }
  elseif($Node -is [System.Collections.IEnumerable] -and $Node -isnot [string]) { foreach($item in $Node){Find-Forbidden $item} }
  elseif($Node -is [string] -and $Node -match '(?i)(postgres(?:ql)?://|database\s*url\s*=)') { throw 'Database URL forbidden' }
}
function Assert-Employ26Config([object]$Config) {
  if($null -eq $Config){throw 'Config must not be null'}
  $allowed='schemaVersion','deploymentMode','database','businessServer','publicServer','domains','tasks','paths','thresholds'
  foreach($name in $Config.PSObject.Properties.Name){if($name -notin $allowed){throw "Unknown top-level property: $name"}}
  Find-Forbidden $Config
  if($Config.schemaVersion -ne 2){throw 'schemaVersion must be 2'}
  if($Config.deploymentMode -ne 'protected-public-ip'){throw 'deploymentMode mismatch'}
  if($Config.database.name -ne 'Employ26' -or $Config.database.address -ne '127.0.0.1' -or [int]$Config.database.port -ne 5432){throw 'Database config mismatch'}
  foreach($item in @($Config.businessServer.api,$Config.businessServer.web)){if($item.address -ne '127.0.0.1'){throw 'Business listener must use loopback'}}
  if([int]$Config.businessServer.api.port -ne 8010 -or [int]$Config.businessServer.web.port -ne 8765){throw 'Business port mismatch'}
  $public=$Config.publicServer
  if($public.address -ne '207.56.8.8' -or [int]$public.sshPort -ne 23421 -or $public.adminUser -ne 'root'){throw 'Public server mismatch'}
  if($public.tunnel.user -ne 'employ26-tunnel' -or $public.tunnel.address -ne '127.0.0.1' -or [int]$public.tunnel.port -ne 28765){throw 'Public tunnel mismatch'}
  $expectedDomains=@('xn--xkrsa875bzrciye600f.monster','xn--xkrsa0ti6rf4cf98d.monster')
  if(@($Config.domains).Count -ne 2){throw 'Exactly two approved domains are required'}
  for($i=0;$i -lt $expectedDomains.Count;$i++){if($Config.domains[$i] -ne $expectedDomains[$i]){throw "Domain mismatch at index $i"}}
  $tasks=@{api='Employ26-v0.3-API';web='Employ26-v0.3-Web';webTunnel='Employ26-v0.3-WebTunnel';health='Employ26-v0.3-Health'}
  foreach($key in $tasks.Keys){if($Config.tasks.$key -ne $tasks[$key]){throw "Task mismatch: $key"}}
  if(@($Config.tasks.PSObject.Properties).Count -ne $tasks.Count){throw 'Unexpected task property'}
  $t=$Config.thresholds
  if([int]$t.logRetentionDays -ne 14 -or [int]$t.healthIntervalSeconds -ne 60 -or [int]$t.recoveryFailures -ne 3 -or [int]$t.recoveryCooldownMinutes -ne 5 -or [int]$t.recoveryMaxInWindow -ne 3 -or [int]$t.recoveryWindowMinutes -ne 30){throw 'Threshold mismatch'}
  $p=$Config.paths
  foreach($path in @($p.repoRoot,$p.runtimeRoot,$p.logRoot,$p.pidRoot,$p.stateRoot,$p.rollbackRoot,$p.sshRoot,$p.adminKey,$p.tunnelKey,$p.knownHosts)){if($path -notmatch '^[A-Za-z]:\\'){throw 'All paths must be absolute'}}
  if($p.repoRoot -ne 'D:\PythonProjects\EmployDashboard-research-workbench-v0.3'){throw 'Repository root mismatch'}
  if($p.runtimeRoot -ne 'C:\ProgramData\Employ26\Runtime'){throw 'Runtime root mismatch'}
  if($p.sshRoot -ne 'C:\ProgramData\Employ26\SSH'){throw 'SSH root mismatch'}
  foreach($path in @($p.logRoot,$p.pidRoot,$p.stateRoot,$p.rollbackRoot)){if(-not (Test-UnderRoot $path $p.runtimeRoot)){throw 'Runtime child path outside runtime root'}}
  foreach($path in @($p.adminKey,$p.tunnelKey,$p.knownHosts)){if(-not (Test-UnderRoot $path $p.sshRoot)){throw 'SSH child path outside SSH root'}}
  return $Config
}
function Import-Employ26Config([Parameter(Mandatory=$true)][string]$Path) {
  if(-not (Test-Path -LiteralPath $Path -PathType Leaf)){throw "Config file not found: $Path"}
  return Assert-Employ26Config (Get-Content -LiteralPath $Path -Raw | ConvertFrom-Json)
}
Export-ModuleMember -Function Import-Employ26Config,Assert-Employ26Config
