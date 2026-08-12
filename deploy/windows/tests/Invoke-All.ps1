$ErrorActionPreference='Stop'
$files=Get-ChildItem -LiteralPath $PSScriptRoot -Filter '*.Tests.ps1' | Sort-Object Name
$failed=0
foreach($file in $files){ & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $file.FullName; if($LASTEXITCODE -ne 0){$failed++} }
if($failed -gt 0){ exit 1 }; exit 0
