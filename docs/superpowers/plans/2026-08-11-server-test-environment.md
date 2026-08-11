# Employ26 v0.3 Server Test Environment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Safely synchronize the approved local branch to the existing isolated server repository, run Employ26 v0.3 against the read-only `Employ26` analytics copy on ports 8010/8765, and expose it only through a local SSH tunnel for protected testing.

**Architecture:** Preserve the existing 8000 API and all production directories. Transfer committed Git objects as a verified bundle, fast-forward only the clean isolated server worktree, build Next.js with its `/api/*` rewrite fixed to the new 8010 backend, and launch two identifiable hidden test processes bound to server loopback. Verify the database boundary, API, proxy, representative real queries, and local tunnel before recording evidence.

**Tech Stack:** Windows PowerShell and CMD, Git bundle/fetch/fast-forward, OpenSSH ProxyJump/SCP, Python 3.13.9, FastAPI/Uvicorn, SQLAlchemy/psycopg3, PostgreSQL 18.4, Node 24.15.0, npm 11.12.1, Next.js 16.2.9, React 19.2.4.

## Global Constraints

- Local repository: `C:\Users\AUS-Babe\Desktop\华南原神大学.monster\EmployDashboard-research-workbench-v0.3`.
- Server isolated repository: `D:\PythonProjects\EmployDashboard-research-workbench-v0.3`.
- Server runtime directory: `D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime`.
- Branch must remain `feat/research-workbench-v1` on both machines.
- The server worktree must be clean and its HEAD must be an ancestor of the approved local HEAD; otherwise stop.
- The existing `127.0.0.1:8000` API must not be stopped, replaced, restarted, or modified.
- The test backend must bind only to `127.0.0.1:8010`.
- The test frontend must bind only to `127.0.0.1:8765`.
- Browser access must use local `127.0.0.1:18765` through SSH; do not open firewall or public ports.
- The backend may connect only to PostgreSQL database `Employ26`; never connect to or modify `eps`.
- Both `default_transaction_read_only` and `transaction_read_only` must be `on`.
- Do not run DDL, DML, migrations, initialization, temporary-table tests, account changes, or materialized-view refreshes.
- Do not print, transfer, document, or commit passwords, tokens, cookies, private keys, full database URLs, or complete recruitment records.
- Do not copy `node_modules`, `.next`, `.test-space`, logs, PID files, `.env`, or Python caches from the local machine.
- Start background processes with `-WindowStyle Hidden` and redirect stdout/stderr to the isolated runtime directory.
- Never stop an unknown process. A test process may be stopped only after PID, executable, absolute command line, and listening port all match this plan.
- Do not modify the stale `Employ26-*` scheduled tasks or create a new startup task, Windows service, reverse proxy, domain, or TLS configuration.
- Do not use `git reset --hard`, force push, non-fast-forward merge, or recursive deletion.
- Do not claim Stage 5 is complete until the ordinary-browser matrix in `VERIFY-DATA-005` has human evidence.

---

### Task 1: Reconfirm local and server preflight boundaries

**Files:**
- Read: `AGENTS.md`
- Read: `docs/superpowers/specs/2026-08-11-server-test-environment-design.md`
- Read: `docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md`
- Read: `backend/db_config.py`
- Read: `frontend/next.config.mjs`
- No file changes.

**Interfaces:**
- Consumes: approved test-environment design and the active SSH connection.
- Produces: immutable values `SOURCE_HEAD`, `SERVER_HEAD`, confirmed target paths, free space, runtime versions, and port ownership for later tasks.

- [ ] **Step 1: Capture the fresh local baseline**

Run from the local repository:

```powershell
git status --short --branch
git branch --show-current
git rev-parse HEAD
git log -5 --oneline --decorate
git diff --check
```

Expected:

- branch is `feat/research-workbench-v1`;
- `git status --short` has no modified or untracked files;
- `git diff --check` exits 0;
- save `git rev-parse HEAD` as `SOURCE_HEAD` in the execution notes.

Stop if the worktree is dirty or the branch differs.

- [ ] **Step 2: Confirm this is a normal local checkout and not a nested worktree or submodule**

Run:

```powershell
git rev-parse --git-dir
git rev-parse --git-common-dir
git rev-parse --show-superproject-working-tree
```

Expected:

- `--git-dir` and `--git-common-dir` both resolve to `.git`;
- `--show-superproject-working-tree` prints nothing.

This records that the existing official implementation checkout is the intended source. Do not create another local worktree for this operational synchronization.

- [ ] **Step 3: Reconfirm the server repository without modifying it**

In the established target SSH shell:

```cmd
cd /d D:\PythonProjects\EmployDashboard-research-workbench-v0.3
git status --short --branch
git branch --show-current
git rev-parse HEAD
git log -5 --oneline --decorate
```

Expected:

- target path is exact;
- branch is `feat/research-workbench-v1`;
- status has no modified or untracked files;
- save the hash as `SERVER_HEAD`.

Stop if the directory, branch, or cleanliness differs.

- [ ] **Step 4: Confirm runtime versions, disk space, and existing listeners**

Run on the server:

```cmd
D:\Conda\python.exe --version
node --version
npm.cmd --version
powershell -NoProfile -Command "Get-PSDrive -Name D | Select-Object Name,Used,Free | Format-List"
powershell -NoProfile -Command "Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -in @(8000,8010,8765) } | Sort-Object LocalPort | Select-Object LocalAddress,LocalPort,OwningProcess | Format-Table -AutoSize"
```

Expected:

- Python `3.13.9`, Node `v24.15.0`, npm `11.12.1`, unless a newer observed version is explicitly recorded and validated;
- drive D has enough free space for one Next.js build and logs;
- port 8000 remains owned by the existing process;
- 8010 and 8765 are not listening.

If 8010 or 8765 is occupied, inspect every owning process before doing anything:

```powershell
$testListeners = Get-NetTCPConnection -State Listen |
  Where-Object { $_.LocalPort -in @(8010,8765) }
foreach ($listener in $testListeners) {
  Get-CimInstance Win32_Process -Filter "ProcessId=$($listener.OwningProcess)" |
    Select-Object ProcessId,Name,ExecutablePath,CommandLine |
    Format-List
}
```

Stop if either port belongs to an unknown or unrelated process.

- [ ] **Step 5: Confirm the existing 8000 process remains out of scope**

Resolve the PID returned for port 8000 in the same command:

```powershell
$old8000 = Get-NetTCPConnection -State Listen -LocalPort 8000
Get-CimInstance Win32_Process -Filter "ProcessId=$($old8000.OwningProcess)" |
  Select-Object ProcessId,Name,ExecutablePath,CommandLine |
  Format-List
```

Expected: the existing Python process remains visible. Record its PID and command line only; do not stop it or infer its working directory when Windows does not expose it.

---

### Task 2: Transfer committed Git objects and fast-forward the isolated server repository

**Files:**
- Temporary local artifact: `C:\Users\AUS-Babe\Desktop\华南原神大学.monster\Employ26-server-sync.bundle`
- Temporary server artifact: `D:\PythonProjects\Employ26-server-sync.bundle`
- Modify through Git fast-forward: tracked files under `D:\PythonProjects\EmployDashboard-research-workbench-v0.3`
- Do not modify ignored runtime files.

**Interfaces:**
- Consumes: clean `SOURCE_HEAD` and `SERVER_HEAD` from Task 1.
- Produces: server isolated repository at exactly `SOURCE_HEAD`, still clean and on the same branch.

- [ ] **Step 1: Prove the confirmed server baseline is an ancestor of the local source**

The confirmed server baseline from the design review is
`e6985314ee7763d62e5af4d7652a57dfc1b17767`. Task 1 must stop if the
server no longer reports this hash. Run locally:

```powershell
$serverHead = 'e6985314ee7763d62e5af4d7652a57dfc1b17767'
$sourceHead = (git rev-parse HEAD).Trim()
git merge-base --is-ancestor $serverHead $sourceHead
```

Expected: exit code 0 and no output.

Stop if the check fails. Do not create a merge commit or overwrite server files.

- [ ] **Step 2: Verify the exact temporary bundle targets do not conflict**

Run locally:

```powershell
$localBundle = 'C:\Users\AUS-Babe\Desktop\华南原神大学.monster\Employ26-server-sync.bundle'
if (Test-Path -LiteralPath $localBundle) { throw "临时 bundle 已存在：$localBundle" }
```

Run on the server:

```cmd
if exist D:\PythonProjects\Employ26-server-sync.bundle exit /b 31
```

Expected: neither file exists. Stop on conflict; do not overwrite an unknown artifact.

- [ ] **Step 3: Create and verify a Git bundle containing the approved branch**

Run locally:

```powershell
git bundle create 'C:\Users\AUS-Babe\Desktop\华南原神大学.monster\Employ26-server-sync.bundle' feat/research-workbench-v1
git bundle verify 'C:\Users\AUS-Babe\Desktop\华南原神大学.monster\Employ26-server-sync.bundle'
Get-Item -LiteralPath 'C:\Users\AUS-Babe\Desktop\华南原神大学.monster\Employ26-server-sync.bundle' |
  Select-Object FullName,Length,LastWriteTime
```

Expected:

- bundle verification succeeds;
- the bundle advertises `refs/heads/feat/research-workbench-v1` at `SOURCE_HEAD`;
- the artifact is a single regular file.

- [ ] **Step 4: Transfer the bundle through the approved SSH jump**

Run locally in an interactive terminal so passwords are entered only at SSH prompts:

```powershell
scp -O -J Administrator@8.163.93.151 -P 22022 `
  'C:\Users\AUS-Babe\Desktop\华南原神大学.monster\Employ26-server-sync.bundle' `
  emcyj@127.0.0.1:D:/PythonProjects/Employ26-server-sync.bundle
```

Expected: transfer exits 0. Do not embed passwords in the command or an environment variable.

- [ ] **Step 5: Verify the received bundle and fetch it without changing the worktree**

Run on the server:

```cmd
cd /d D:\PythonProjects\EmployDashboard-research-workbench-v0.3
git bundle verify D:\PythonProjects\Employ26-server-sync.bundle
git fetch D:\PythonProjects\Employ26-server-sync.bundle feat/research-workbench-v1
git rev-parse FETCH_HEAD
```

Expected: `FETCH_HEAD` equals `SOURCE_HEAD`.

- [ ] **Step 6: Fast-forward only**

Run on the server:

```cmd
git merge --ff-only FETCH_HEAD
git rev-parse HEAD
git status --short --branch
```

Expected:

- merge reports a fast-forward;
- HEAD equals `SOURCE_HEAD`;
- branch is unchanged;
- worktree is clean.

- [ ] **Step 7: Remove only the two verified temporary bundle files**

First re-resolve both absolute paths and confirm they are the intended single files. Then remove the server file:

```powershell
$serverBundle = 'D:\PythonProjects\Employ26-server-sync.bundle'
$resolved = (Resolve-Path -LiteralPath $serverBundle).Path
if ($resolved -ne $serverBundle) { throw "服务器 bundle 路径异常：$resolved" }
Remove-Item -LiteralPath $serverBundle -Force
```

Remove the local file with the same explicit check:

```powershell
$localBundle = 'C:\Users\AUS-Babe\Desktop\华南原神大学.monster\Employ26-server-sync.bundle'
$resolved = (Resolve-Path -LiteralPath $localBundle).Path
if ($resolved -ne $localBundle) { throw "本地 bundle 路径异常：$resolved" }
Remove-Item -LiteralPath $localBundle -Force
```

Expected: only the two bundle files are removed. No recursive deletion is permitted.

---

### Task 3: Run the synchronized server baseline tests

**Files:**
- Read: `backend/tests/*.py`
- Read: `frontend/package.json`
- Build cache may update under ignored `frontend/.next` and `frontend/*.tsbuildinfo`.
- No tracked file changes.

**Interfaces:**
- Consumes: clean synchronized server repository at `SOURCE_HEAD`.
- Produces: verified Python, backend unit-test, TypeScript, ESLint, and Git baseline before starting services.

- [ ] **Step 1: Verify dependency manifests did not change across the synchronization range**

Run on the server. The left side is the confirmed pre-sync server baseline; `HEAD`
is the synchronized source:

```cmd
git diff --name-only e6985314ee7763d62e5af4d7652a57dfc1b17767 HEAD -- backend frontend\package.json frontend\package-lock.json
```

Expected for the currently approved range: no dependency or business-code file output. If manifests changed, stop and review the exact diff before any install; do not upgrade dependencies opportunistically.

- [ ] **Step 2: Run all backend unit tests**

Run:

```cmd
cd /d D:\PythonProjects\EmployDashboard-research-workbench-v0.3\backend
D:\Conda\python.exe -m unittest discover -s tests -v
```

Expected: 14 tests pass, 0 failures and 0 errors. If the count changes because tracked tests changed, record the observed count and require 0 failures/errors.

- [ ] **Step 3: Compile the backend package**

Run from the repository root:

```cmd
cd /d D:\PythonProjects\EmployDashboard-research-workbench-v0.3
D:\Conda\python.exe -m compileall -q backend
```

Expected: exit code 0 and no syntax-error output.

- [ ] **Step 4: Run TypeScript checking**

Run:

```cmd
cd /d D:\PythonProjects\EmployDashboard-research-workbench-v0.3\frontend
node node_modules\typescript\bin\tsc --noEmit
```

Expected: exit code 0 and no TypeScript errors.

- [ ] **Step 5: Run the full frontend ESLint check**

Run:

```cmd
npm.cmd run lint
```

Expected: exit code 0 with no ESLint errors.

- [ ] **Step 6: Verify tracked files remain clean**

Run:

```cmd
cd /d D:\PythonProjects\EmployDashboard-research-workbench-v0.3
git status --short --branch
git diff --check
```

Expected: clean branch and exit code 0. Stop if any tracked file changed.

---

### Task 4: Build the test frontend with the 8010 proxy fixed at build time

**Files:**
- Generated/replaceable: `frontend/.next/` (Git ignored)
- Read: `frontend/next.config.mjs`
- No tracked file changes.

**Interfaces:**
- Consumes: passing Task 3 baseline and existing server `node_modules`.
- Produces: a Next.js production build whose `/api/*` rewrite targets `http://127.0.0.1:8010`.

- [ ] **Step 1: Confirm frontend test port is still free immediately before build**

Run on the server:

```powershell
$listeners = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
  Where-Object { $_.LocalPort -in @(8010,8765) }
if ($listeners) { $listeners | Format-Table -AutoSize; throw '测试端口已被占用' }
```

Expected: no listeners.

- [ ] **Step 2: Build using CMD environment syntax and Webpack**

Run in a server CMD shell:

```cmd
cd /d D:\PythonProjects\EmployDashboard-research-workbench-v0.3\frontend
set DASHBOARD_API_ORIGIN=http://127.0.0.1:8010
npm.cmd run build -- --webpack
```

Expected:

- build exits 0;
- Next.js reports successful production compilation;
- no route build failure;
- no Turbopack junction-boundary error because this command explicitly uses Webpack.

- [ ] **Step 3: Confirm the build did not change tracked files**

Run:

```cmd
cd /d D:\PythonProjects\EmployDashboard-research-workbench-v0.3
git status --short --branch
```

Expected: clean worktree.

---

### Task 5: Start and verify the isolated read-only backend

**Files:**
- Runtime artifact: `D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime\run-id.txt`
- Runtime artifact: timestamped API stdout log generated from `$runId`
- Runtime artifact: timestamped API stderr log generated from `$runId`
- Runtime artifact: `...\api.pid`
- No tracked file changes.

**Interfaces:**
- Consumes: passing backend tests, free port 8010, and existing server database configuration.
- Produces: identifiable hidden Python process bound to `127.0.0.1:8010`, plus health and read-only database evidence.

- [ ] **Step 1: Create or reuse only the approved runtime directory**

Run on the server in PowerShell:

```powershell
$repo = 'D:\PythonProjects\EmployDashboard-research-workbench-v0.3'
$runtime = 'D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime'
$resolvedRepo = (Resolve-Path -LiteralPath $repo).Path
if ($resolvedRepo -ne $repo) { throw "仓库路径异常：$resolvedRepo" }
if (-not (Test-Path -LiteralPath $runtime)) {
  New-Item -ItemType Directory -Path $runtime | Out-Null
}
$resolvedRuntime = (Resolve-Path -LiteralPath $runtime).Path
if ($resolvedRuntime -ne $runtime) { throw "运行目录异常：$resolvedRuntime" }
$runId = Get-Date -Format 'yyyyMMdd-HHmmss'
Set-Content -LiteralPath (Join-Path $runtime 'run-id.txt') -Value $runId -Encoding ascii
```

Expected: exact paths resolve and a new run ID is recorded. Do not remove earlier timestamped logs.

- [ ] **Step 2: Start the backend with an absolute script path**

Continue in the same PowerShell process so `$runId` remains defined:

```powershell
$env:EMPLOYDATA_DASHBOARD_HOST = '127.0.0.1'
$env:EMPLOYDATA_DASHBOARD_PORT = '8010'
$env:EMPLOYDATA_DASHBOARD_PREWARM = '0'
$apiOut = Join-Path $runtime "api-$runId.out.log"
$apiErr = Join-Path $runtime "api-$runId.err.log"
$api = Start-Process `
  -FilePath 'D:\Conda\python.exe' `
  -ArgumentList (Join-Path $repo 'backend\run.py') `
  -WorkingDirectory (Join-Path $repo 'backend') `
  -WindowStyle Hidden `
  -PassThru `
  -RedirectStandardOutput $apiOut `
  -RedirectStandardError $apiErr
Set-Content -LiteralPath (Join-Path $runtime 'api.pid') -Value $api.Id -Encoding ascii
$api.Id
```

Expected: a numeric PID is returned and recorded.

- [ ] **Step 3: Wait for the backend listener using a bounded condition check**

Continue in PowerShell:

```powershell
$deadline = (Get-Date).AddSeconds(30)
do {
  $apiListener = Get-NetTCPConnection -State Listen -LocalPort 8010 -ErrorAction SilentlyContinue
  if ($apiListener) { break }
  if ($api.HasExited) { throw "后端提前退出，退出码：$($api.ExitCode)" }
  Start-Sleep -Milliseconds 250
} while ((Get-Date) -lt $deadline)
if (-not $apiListener) { throw '后端未在 30 秒内监听 8010' }
```

Expected: a listener appears before the deadline without using an arbitrary long sleep.

- [ ] **Step 4: Verify PID, executable, absolute command line, and listener**

Run with the PID from `api.pid`:

```powershell
$apiPid = [int](Get-Content -LiteralPath (Join-Path $runtime 'api.pid'))
Get-CimInstance Win32_Process -Filter "ProcessId=$apiPid" |
  Select-Object ProcessId,Name,ExecutablePath,CommandLine |
  Format-List
Get-NetTCPConnection -State Listen -LocalPort 8010 |
  Select-Object LocalAddress,LocalPort,OwningProcess |
  Format-Table -AutoSize
```

Expected:

- executable is `D:\Conda\python.exe`;
- command line contains the absolute isolated `backend\run.py` path;
- listener is exactly `127.0.0.1:8010` and owned by the recorded PID.

If the process exits, read only the current run's two log files and stop.

- [ ] **Step 5: Verify the database name and both read-only flags through the approved access layer**

Run from the server backend directory:

```powershell
& 'D:\Conda\python.exe' -c 'from db import fetch_rows; print(fetch_rows("SELECT current_database() AS database, current_setting(''default_transaction_read_only'') AS default_ro, current_setting(''transaction_read_only'') AS transaction_ro"))'
```

Expected output contains only:

```text
database: Employ26
default_ro: on
transaction_ro: on
```

Do not print the engine URL or configuration object. Stop the new backend if any value differs.

- [ ] **Step 6: Verify backend health, OpenAPI, and registry version**

Run:

```powershell
Invoke-RestMethod 'http://127.0.0.1:8010/api/health'
$openapi = Invoke-RestMethod 'http://127.0.0.1:8010/openapi.json'
if ($openapi.paths.PSObject.Properties.Name -notcontains '/api/research/registry') {
  throw 'OpenAPI 缺少研究注册表路由'
}
$registry = Invoke-RestMethod 'http://127.0.0.1:8010/api/research/registry'
if ($registry.version -ne 'research-registry-2026-08-11-v2') {
  throw "注册表版本错误：$($registry.version)"
}
```

Expected: health status `ok`, OpenAPI contains the research route, and registry version is v2.

---

### Task 6: Start and verify the isolated frontend and same-origin proxy

**Files:**
- Runtime artifact: timestamped frontend stdout log generated from `$runId`
- Runtime artifact: timestamped frontend stderr log generated from `$runId`
- Runtime artifact: `...\web.pid`
- No tracked file changes.

**Interfaces:**
- Consumes: successful Task 4 build and healthy 8010 backend.
- Produces: identifiable hidden Node process bound to `127.0.0.1:8765`, with `/workbench` and proxied v2 registry working.

- [ ] **Step 1: Start Next.js with explicit loopback host and port**

Run on the server in PowerShell:

```powershell
$repo = 'D:\PythonProjects\EmployDashboard-research-workbench-v0.3'
$runtime = 'D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime'
$runId = Get-Content -LiteralPath (Join-Path $runtime 'run-id.txt')
$nextCli = Join-Path $repo 'frontend\node_modules\next\dist\bin\next'
$webOut = Join-Path $runtime "web-$runId.out.log"
$webErr = Join-Path $runtime "web-$runId.err.log"
$web = Start-Process `
  -FilePath 'node' `
  -ArgumentList $nextCli,'start','-H','127.0.0.1','-p','8765' `
  -WorkingDirectory (Join-Path $repo 'frontend') `
  -WindowStyle Hidden `
  -PassThru `
  -RedirectStandardOutput $webOut `
  -RedirectStandardError $webErr
Set-Content -LiteralPath (Join-Path $runtime 'web.pid') -Value $web.Id -Encoding ascii
$web.Id
```

Expected: a numeric Node PID is returned and recorded.

- [ ] **Step 2: Wait for the frontend listener using a bounded condition check**

Continue in PowerShell:

```powershell
$deadline = (Get-Date).AddSeconds(30)
do {
  $webListener = Get-NetTCPConnection -State Listen -LocalPort 8765 -ErrorAction SilentlyContinue
  if ($webListener) { break }
  if ($web.HasExited) { throw "前端提前退出，退出码：$($web.ExitCode)" }
  Start-Sleep -Milliseconds 250
} while ((Get-Date) -lt $deadline)
if (-not $webListener) { throw '前端未在 30 秒内监听 8765' }
```

Expected: a listener appears before the deadline.

- [ ] **Step 3: Verify PID, command line, and loopback listener**

Run:

```powershell
$webPid = [int](Get-Content -LiteralPath (Join-Path $runtime 'web.pid'))
Get-CimInstance Win32_Process -Filter "ProcessId=$webPid" |
  Select-Object ProcessId,Name,ExecutablePath,CommandLine |
  Format-List
Get-NetTCPConnection -State Listen -LocalPort 8765 |
  Select-Object LocalAddress,LocalPort,OwningProcess |
  Format-Table -AutoSize
```

Expected:

- process is Node;
- command line contains the absolute isolated Next.js CLI path, `-H 127.0.0.1`, and `-p 8765`;
- listener is exactly `127.0.0.1:8765` and owned by the recorded PID.

- [ ] **Step 4: Verify the page and proxy**

Run:

```powershell
$page = Invoke-WebRequest 'http://127.0.0.1:8765/workbench' -UseBasicParsing
if ($page.StatusCode -ne 200) { throw "工作区状态码：$($page.StatusCode)" }
$proxiedRegistry = Invoke-RestMethod 'http://127.0.0.1:8765/api/research/registry'
if ($proxiedRegistry.version -ne 'research-registry-2026-08-11-v2') {
  throw "前端代理注册表版本错误：$($proxiedRegistry.version)"
}
```

Expected: `/workbench` is HTTP 200 and the frontend proxy returns registry v2. This proves the build points to 8010 rather than the old 8000 API.

- [ ] **Step 5: Verify old and new listeners coexist**

Run:

```powershell
Get-NetTCPConnection -State Listen |
  Where-Object { $_.LocalPort -in @(8000,8010,8765) } |
  Sort-Object LocalPort |
  Select-Object LocalAddress,LocalPort,OwningProcess |
  Format-Table -AutoSize
```

Expected: three loopback listeners are present, and the old 8000 PID is unchanged from Task 1.

---

### Task 7: Run representative real-data API checks and establish the protected local tunnel

**Files:**
- Read: `backend/research_registry.py`
- Read: `docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md`
- No tracked file changes.

**Interfaces:**
- Consumes: healthy 8010 backend and 8765 frontend.
- Produces: representative real-query responses plus a local `127.0.0.1:18765` test entry.

- [ ] **Step 1: Read the v2 registry and select exact registered request bodies**

Run on the server:

```powershell
$registry = Invoke-RestMethod 'http://127.0.0.1:8010/api/research/registry'
$registry.metrics | Select-Object id,name,unit
$registry.combinations | Select-Object id,metric,observation,grouping
```

Use the actual v2 field names from the response. Do not guess request property names and do not open unregistered combinations.

- [ ] **Step 2: Execute the three exact representative registered scenarios through 8010**

Run on the server in PowerShell:

```powershell
$context = @{
  date_range = ''
  platforms = @()
  quality_layers = @('verified', 'high-confidence')
  filters = @()
  comparison = ''
}

$monthBody = @{
  metric = 'recruitment_record_count'
  observation = 'publish_month'
  group_by = ''
  context = $context
}

$occupationSkillBody = @{
  metric = 'skill_tagged_record_count'
  observation = 'hard_skill_category'
  group_by = 'occupation_major'
  context = $context
}

$platformBody = @{
  metric = 'recruitment_record_count'
  observation = 'source_platform'
  group_by = ''
  context = $context
}

function Invoke-ResearchQuery([hashtable]$body) {
  Invoke-RestMethod `
    -Uri 'http://127.0.0.1:8010/api/research/query' `
    -Method Post `
    -ContentType 'application/json' `
    -Body ($body | ConvertTo-Json -Depth 10)
}

$monthResult = Invoke-ResearchQuery $monthBody
$occupationSkillResult = Invoke-ResearchQuery $occupationSkillBody
$platformResult = Invoke-ResearchQuery $platformBody

$results = @($monthResult, $occupationSkillResult, $platformResult)
foreach ($result in $results) {
  if (-not $result.points -or $result.points.Count -eq 0) { throw '真实查询没有返回结果点' }
  if (-not $result.evidence.id) { throw '缺少证据编号' }
  if (-not $result.evidence.source_view) { throw '缺少来源视图' }
  if ($null -eq $result.quality.denominator) { throw '缺少质量分母' }
  if (-not $result.quality.limitations) { throw '缺少限制说明' }
  [pscustomobject]@{
    query_id = $result.query_id
    points = $result.points.Count
    evidence_id = $result.evidence.id
    source_view = $result.evidence.source_view
    denominator = $result.quality.denominator
    returned_value = $result.quality.returned_value
    quality_filter_applied = $result.quality.quality_filter_applied
  }
}

if ($platformResult.quality.quality_filter_applied -ne $false) {
  throw '当前来源没有 NLP 质量层列，不得报告质量筛选已应用'
}
if (($platformResult.quality.requested_quality_layers -join ',') -ne 'verified,high-confidence') {
  throw '质量层选择没有被如实记录到证据上下文'
}
```

These bodies map exactly to registered v2 combinations:

1. `records-by-month`;
2. `hard-skill-category-by-occupation`;
3. `records-by-platform`.

For every response assert and record:

- HTTP success;
- non-empty real result points;
- evidence ID present;
- source view and value fields present;
- denominator present;
- coverage and limitation text present;
- no generated conclusion;
- the quality filter is not falsely reported as applied.

Expected: all three requests succeed without repeating the previously completed 12/12 source-view sum audit.

- [ ] **Step 3: Confirm the local tunnel target port is free**

Run locally:

```powershell
Get-NetTCPConnection -State Listen -LocalPort 18765 -ErrorAction SilentlyContinue
```

Expected: no listener. If occupied, inspect the owning process and stop; do not kill it automatically.

- [ ] **Step 4: Establish an interactive SSH local-forward session**

Run locally and keep the session open:

```powershell
ssh -N `
  -o ExitOnForwardFailure=yes `
  -L 127.0.0.1:18765:127.0.0.1:8765 `
  -J Administrator@8.163.93.151 `
  -p 22022 `
  emcyj@127.0.0.1
```

Enter the two passwords only at SSH prompts. Expected: the process remains running with no forwarding error.

- [ ] **Step 5: Verify the tunnel from the local machine**

In a second local shell:

```powershell
$page = Invoke-WebRequest 'http://127.0.0.1:18765/workbench' -UseBasicParsing
$registry = Invoke-RestMethod 'http://127.0.0.1:18765/api/research/registry'
$page.StatusCode
$registry.version
```

Expected:

```text
200
research-registry-2026-08-11-v2
```

- [ ] **Step 6: Hand the ordinary-browser test entry to the user**

Provide:

```text
http://127.0.0.1:18765/workbench
```

State explicitly that the URL is a protected temporary test entry dependent on the SSH tunnel and server processes. Ask the user to perform the three-scenario, console, viewport, keyboard, reduced-motion, and native 200% checks from `VERIFY-DATA-005`. Do not claim those manual checks passed before the user reports evidence.

---

### Task 8: Record evidence, commit traceability, and synchronize the final documentation delta

**Files:**
- Create: `docs/verification/2026-08-11_SERVER-TEST-RUNTIME.md`
- Modify: `docs/README.md`
- Modify: `docs/CHANGELOG.md`
- Modify: `docs/v0.3/04-开发记录/2026-08-11_当前进度与后续任务交付说明_v0.3.md`
- Modify: `docs/v0.3/00-项目治理/2026-08-08_方案决策索引_v0.3.md`

**Interfaces:**
- Consumes: all captured commands, exit codes, PIDs, listeners, versions, hashes, health responses, representative query metadata, and user-reported browser results.
- Produces: auditable verification and commit mapping; server repository synchronized to the final local documentation HEAD without rebuilding because the delta is documentation-only.

- [ ] **Step 1: Write the runtime verification record**

Create `docs/verification/2026-08-11_SERVER-TEST-RUNTIME.md` with these exact sections:

```markdown
# Employ26 v0.3 服务器隔离测试环境运行验证

| 字段 | 实测内容 |
|---|---|
| 日期 | 2026-08-11 |
| 本地分支与 HEAD | 实际值 |
| 服务器分支与 HEAD | 实际值 |
| 服务器目录 | D:\PythonProjects\EmployDashboard-research-workbench-v0.3 |
| 数据库 | Employ26，只读 |
| 旧 API | 127.0.0.1:8000，未修改 |
| 新后端 | 127.0.0.1:8010，PID 与命令行摘要 |
| 新前端 | 127.0.0.1:8765，PID 与命令行摘要 |
| 本地入口 | http://127.0.0.1:18765/workbench |

## 1. 范围和非目标
## 2. Git 同步证据
## 3. 自动化测试与构建
## 4. 数据库只读边界
## 5. 进程、端口和日志
## 6. 健康检查、代理和注册表
## 7. 三个代表性真实查询
## 8. 普通浏览器人工验收
## 9. 已知限制与恢复方式
## 10. 退出判断
```

Populate every section with actual commands, exit codes, counts, and limitations. Redact secrets and full records. If ordinary-browser checks are not yet reported, mark only that section as pending and keep Stage 5 incomplete.

- [ ] **Step 2: Update documentation entry points and current handoff**

Add the new verification link to `docs/README.md`. Add an actual-results entry to `docs/CHANGELOG.md`. Update `HANDOFF-002` so it distinguishes:

- server test environment running;
- database/API automated checks passed;
- ordinary-browser checks passed or still pending;
- no formal deployment, public entry, or startup service.

Do not erase historical statements; label superseded runtime facts with the new verification reference.

- [ ] **Step 3: Run documentation self-checks**

Run locally:

```powershell
git diff --check
rg -n "TBD|TODO|待定|阶段 5 全部通过|正式上线|公网" `
  docs/verification/2026-08-11_SERVER-TEST-RUNTIME.md `
  docs/CHANGELOG.md `
  docs/v0.3/04-开发记录/2026-08-11_当前进度与后续任务交付说明_v0.3.md
git status --short
git diff --stat
```

Expected:

- no whitespace errors;
- no placeholders;
- any mention of formal deployment/public access is explicitly negative;
- Stage 5 completion wording matches the actual browser evidence.

- [ ] **Step 4: Commit the verification record as one theme**

Run:

```powershell
git add docs/verification/2026-08-11_SERVER-TEST-RUNTIME.md docs/README.md docs/CHANGELOG.md docs/v0.3/04-开发记录/2026-08-11_当前进度与后续任务交付说明_v0.3.md
git commit -m "docs(TEST-001): 记录服务器隔离测试运行验证"
git rev-parse HEAD
```

Save the resulting hash as `VERIFY_COMMIT`.

- [ ] **Step 5: Add the actual commit mapping and commit it separately**

Add `VERIFY_COMMIT` and the current implementation-plan/design commits to the TEST-001 mapping in `docs/v0.3/00-项目治理/2026-08-08_方案决策索引_v0.3.md`. Then run:

```powershell
git add docs/v0.3/00-项目治理/2026-08-08_方案决策索引_v0.3.md
git commit -m "docs(TEST-001): 回填服务器测试提交映射"
git status --short --branch
git log -5 --oneline --decorate
```

Expected: clean local worktree. Save the final hash as `FINAL_HEAD`.

- [ ] **Step 6: Prove and synchronize the documentation-only final delta**

Exactly two documentation commits were created in Steps 4 and 5. Resolve the
pre-documentation server runtime HEAD and the final local HEAD directly from
the local history, then inspect every changed path:

```powershell
$serverRuntimeHead = (git rev-parse HEAD~2).Trim()
$finalHead = (git rev-parse HEAD).Trim()
git diff --name-only $serverRuntimeHead $finalHead
```

Expected: only these documentation paths appear:

```text
docs/verification/2026-08-11_SERVER-TEST-RUNTIME.md
docs/README.md
docs/CHANGELOG.md
docs/v0.3/04-开发记录/2026-08-11_当前进度与后续任务交付说明_v0.3.md
docs/v0.3/00-项目治理/2026-08-08_方案决策索引_v0.3.md
```

If a business-code or dependency file appears, stop and review rather than
assuming no rebuild is needed.

Verify fresh temporary targets do not exist:

```powershell
$localDocsBundle = 'C:\Users\AUS-Babe\Desktop\华南原神大学.monster\Employ26-server-docs-sync.bundle'
if (Test-Path -LiteralPath $localDocsBundle) { throw "文档 bundle 已存在：$localDocsBundle" }
```

On the server:

```cmd
if exist D:\PythonProjects\Employ26-server-docs-sync.bundle exit /b 32
```

Create and verify the final branch bundle locally:

```powershell
git bundle create $localDocsBundle feat/research-workbench-v1
git bundle verify $localDocsBundle
```

Transfer it interactively without embedding passwords:

```powershell
scp -O -J Administrator@8.163.93.151 -P 22022 `
  $localDocsBundle `
  emcyj@127.0.0.1:D:/PythonProjects/Employ26-server-docs-sync.bundle
```

Verify, fetch, and fast-forward on the server:

```cmd
cd /d D:\PythonProjects\EmployDashboard-research-workbench-v0.3
git status --short --branch
git bundle verify D:\PythonProjects\Employ26-server-docs-sync.bundle
git fetch D:\PythonProjects\Employ26-server-docs-sync.bundle feat/research-workbench-v1
git merge --ff-only FETCH_HEAD
git rev-parse HEAD
git status --short --branch
```

Expected: the server fast-forwards to `FINAL_HEAD` and remains clean.

Remove only the two explicit bundle files after resolving their paths:

```powershell
$serverDocsBundle = 'D:\PythonProjects\Employ26-server-docs-sync.bundle'
$resolvedServerDocsBundle = (Resolve-Path -LiteralPath $serverDocsBundle).Path
if ($resolvedServerDocsBundle -ne $serverDocsBundle) {
  throw "服务器文档 bundle 路径异常：$resolvedServerDocsBundle"
}
Remove-Item -LiteralPath $serverDocsBundle -Force
```

Locally:

```powershell
$resolvedLocalDocsBundle = (Resolve-Path -LiteralPath $localDocsBundle).Path
if ($resolvedLocalDocsBundle -ne $localDocsBundle) {
  throw "本地文档 bundle 路径异常：$resolvedLocalDocsBundle"
}
Remove-Item -LiteralPath $localDocsBundle -Force
```

- [ ] **Step 7: Run the final server and runtime verification gate**

Run on the server:

```cmd
cd /d D:\PythonProjects\EmployDashboard-research-workbench-v0.3
git rev-parse HEAD
git status --short --branch
```

Run runtime checks:

```powershell
Invoke-RestMethod 'http://127.0.0.1:8010/api/health'
(Invoke-RestMethod 'http://127.0.0.1:8765/api/research/registry').version
Get-NetTCPConnection -State Listen |
  Where-Object { $_.LocalPort -in @(8000,8010,8765) } |
  Sort-Object LocalPort |
  Select-Object LocalAddress,LocalPort,OwningProcess |
  Format-Table -AutoSize
```

Run locally through the tunnel:

```powershell
(Invoke-WebRequest 'http://127.0.0.1:18765/workbench' -UseBasicParsing).StatusCode
(Invoke-RestMethod 'http://127.0.0.1:18765/api/research/registry').version
```

Expected:

- server HEAD equals `FINAL_HEAD` and worktree is clean;
- backend health is `ok`;
- both direct and tunneled registry versions are v2;
- old 8000 PID remains unchanged;
- 8010 and 8765 remain owned by the recorded test PIDs;
- tunneled `/workbench` returns 200.

- [ ] **Step 8: Deliver the exact status without overstating it**

Report:

- final local and server hashes;
- test commands and actual counts;
- database name and read-only flags;
- 8000/8010/8765 PIDs and ownership summary;
- protected local URL;
- log paths without secret content;
- ordinary-browser checks completed versus pending;
- the fact that this is not formal deployment, not public, and not guaranteed across server restart;
- safe restart and safe stop procedures for the two identified test processes.

Do not report success if any automated gate failed or if the tunnel is not reachable.
