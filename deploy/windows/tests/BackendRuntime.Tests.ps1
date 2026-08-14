$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'TestHarness.ps1')

$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$start = Get-Content -Raw (Join-Path $repo 'scripts\start-backend.ps1')
$requirements = Join-Path $repo 'backend\requirements.txt'

Describe 'Employ26 backend runtime contract' {
    It 'has a reproducible dependency manifest' {
        if (-not (Test-Path -LiteralPath $requirements)) { throw 'backend/requirements.txt is missing.' }
        $content = Get-Content -Raw $requirements
        Assert-Match $content '(?im)^fastapi'
        Assert-Match $content '(?im)^uvicorn'
        Assert-Match $content '(?im)^SQLAlchemy'
    }

    It 'does not hard-code the historical D drive runtime' {
        if ($start -match 'D:\\Conda\\python\.exe|D:\\PythonProjects\\EmployDashboard') {
            throw 'scripts/start-backend.ps1 still points to the historical runtime.'
        }
    }
}

Complete-TestRun
