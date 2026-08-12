$script:TestFailures = 0
function Describe([string]$Name,[scriptblock]$Body){ Write-Host "Describe: $Name"; & $Body }
function It([string]$Name,[scriptblock]$Body){ try { & $Body; Write-Host "PASS: $Name" -ForegroundColor Green } catch { $script:TestFailures++; Write-Host "FAIL: $Name - $($_.Exception.Message)" -ForegroundColor Red } }
function Assert-Equal($Actual,$Expected){ if($Actual -ne $Expected){ throw "Expected '$Expected' but got '$Actual'" } }
function Assert-True($Value){ if(-not [bool]$Value){ throw 'Expected true' } }
function Assert-False($Value){ if([bool]$Value){ throw 'Expected false' } }
function Assert-Match([string]$Actual,[string]$Pattern){ if($Actual -notmatch $Pattern){ throw "Expected '$Actual' to match '$Pattern'" } }
function Assert-Throws([scriptblock]$Body){ $thrown=$false; try { & $Body } catch { $thrown=$true }; if(-not $thrown){ throw 'Expected scriptblock to throw' } }
function Complete-TestRun { if($script:TestFailures -gt 0){ exit 1 }; Write-Host "ALL TESTS PASSED" -ForegroundColor Green; exit 0 }
