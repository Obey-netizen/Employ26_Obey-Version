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
  $allowed='schemaVersion','deploymentMode','database','businessServer','jumpHost','tasks','paths','thresholds','caddy'
  foreach($name in $Config.PSObject.Properties.Name){if($name -notin $allowed){throw "Unknown top-level property: $name"}}
  Find-Forbidden $Config
  if($Config.schemaVersion -ne 1){throw 'schemaVersion must be 1'}
  if($Config.deploymentMode -ne 'protected-public-ip'){throw 'deploymentMode mismatch'}
  if($Config.database.name -ne 'Employ26' -or $Config.database.address -ne '127.0.0.1' -or [int]$Config.database.port -ne 5432){throw 'Database config mismatch'}
  foreach($item in @($Config.businessServer.api,$Config.businessServer.web,$Config.businessServer.tunnel)){if($item.address -ne '127.0.0.1'){throw 'Business listener must use loopback'}}
  if([int]$Config.businessServer.api.port -ne 8010 -or [int]$Config.businessServer.web.port -ne 8765 -or [int]$Config.businessServer.tunnel.port -ne 28765){throw 'Business port mismatch'}
  if($Config.jumpHost.address -ne '127.0.0.1' -or [int]$Config.jumpHost.managementPort -ne 22022 -or [int]$Config.jumpHost.publicHttpPort -ne 80 -or [int]$Config.jumpHost.publicHttpsPort -ne 443){throw 'Jump host config mismatch'}
  $tasks=@{postgresql='Employ26-PostgreSQL18';api='Employ26-v0.3-API';web='Employ26-v0.3-Web';webTunnel='Employ26-v0.3-WebTunnel';health='Employ26-v0.3-Health';caddy='Employ26-v0.3-Caddy';publicHealth='Employ26-v0.3-PublicHealth'}
  foreach($key in $tasks.Keys){if($Config.tasks.$key -ne $tasks[$key]){throw "Task mismatch: $key"}}
  $t=$Config.thresholds
  if([int]$t.logRetentionDays -ne 14 -or [int]$t.healthIntervalSeconds -ne 60 -or [int]$t.recoveryFailures -ne 3 -or [int]$t.recoveryCooldownMinutes -ne 5 -or [int]$t.recoveryMaxInWindow -ne 3 -or [int]$t.recoveryWindowMinutes -ne 30){throw 'Threshold mismatch'}
  $p=$Config.paths
  foreach($path in @($p.runtimeRoot,$p.deploymentRoot,$p.logRoot,$p.caddyRoot,$p.basicAuthHashPath)){if($path -notmatch '^[A-Za-z]:\\'){throw 'All paths must be absolute'}}
  if(-not (Test-UnderRoot $p.deploymentRoot $p.runtimeRoot)){throw 'deploymentRoot outside runtimeRoot'}
  if(-not (Test-UnderRoot $p.logRoot $p.deploymentRoot)){throw 'logRoot outside deploymentRoot'}
  if(-not (Test-UnderRoot $p.basicAuthHashPath (Split-Path $p.caddyRoot -Parent))){throw 'basicAuthHashPath outside Caddy root'}
  if($Config.caddy.version -ne '2.11.4' -or $Config.caddy.url -ne 'https://github.com/caddyserver/caddy/releases/download/v2.11.4/caddy_2.11.4_windows_amd64.zip' -or $Config.caddy.sha512 -ne 'cd5ccfd86a4b40732cf715890d0dca5bf3f63adefec5a7914de85adf240c60ce7e5d2791631b88ef9758e46b23bb1730e020b9c5d696889740b284ffd4788e35'){throw 'Caddy release metadata mismatch'}
  return $Config
}
function Import-Employ26Config([Parameter(Mandatory=$true)][string]$Path) {
  if(-not (Test-Path -LiteralPath $Path -PathType Leaf)){throw "Config file not found: $Path"}
  return Assert-Employ26Config (Get-Content -LiteralPath $Path -Raw | ConvertFrom-Json)
}
Export-ModuleMember -Function Import-Employ26Config,Assert-Employ26Config
