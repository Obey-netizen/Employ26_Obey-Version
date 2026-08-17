$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'TestHarness.ps1')

$scriptPath=Join-Path $PSScriptRoot 'Invoke-ObeyLoadEvidence.ps1'

Describe 'OBEY read-only load evidence collector safety contract' {
 It 'exposes a side-effect-free plan without any target' {
  $planJson=& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $scriptPath -PlanOnly
  if($LASTEXITCODE -ne 0){throw "plan failed with exit $LASTEXITCODE"}
  $plan=$planJson | Out-String | ConvertFrom-Json
  Assert-Equal $plan.component 'obey-load-evidence'
  Assert-True $plan.requiresExplicitTarget
  Assert-True $plan.requiresApprovedTarget
  Assert-Equal ($plan.methods -join ',') 'GET'
 }

 It 'refuses execution without an explicitly approved HTTPS target' {
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $scriptPath
  if($LASTEXITCODE -eq 0){throw 'missing target was accepted'}
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $scriptPath -Target 'http://example.invalid' -ApprovedTarget 'http://example.invalid'
  if($LASTEXITCODE -eq 0){throw 'non-HTTPS target was accepted'}
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $scriptPath -Target 'https://example.invalid' -ApprovedTarget 'https://other.invalid'
  if($LASTEXITCODE -eq 0){throw 'unapproved HTTPS target was accepted'}
 }

 It 'contains no write HTTP verb and no deployment operation' {
  $source=Get-Content -Raw -LiteralPath $scriptPath
  Assert-Match $source 'Invoke-WebRequest'
  Assert-Match $source "-Method 'GET'"
  Assert-False ($source -match "-Method '(POST|PUT|PATCH|DELETE)'")
  Assert-False ($source -match 'Start-Process|Restart-Service|Stop-Service|Set-Service|schtasks')
 }
}

Complete-TestRun
