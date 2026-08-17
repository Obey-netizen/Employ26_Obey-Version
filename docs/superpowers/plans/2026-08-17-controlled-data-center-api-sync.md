# Controlled Data-Center API Compatibility Sync Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Safely add the local data-center API compatibility contract to the existing server isolation worktree and restart only its existing loopback API service.

**Architecture:** The server FastAPI service on `127.0.0.1:8010` receives the minimal implementation required to expose `/api/data-center/capabilities` and `/api/data-center/query`. The existing Next.js `/api/*` rewrite remains unchanged and can proxy these endpoints for the current local frontend. A checksum-verified, narrow patch is used instead of any repository copy, merge, reset, or deployment process.

**Tech Stack:** Python/FastAPI, existing registered-query execution layer, Windows Task Scheduler, PowerShell, OpenSSH, SHA-256.

## Global Constraints

- 2026-08-17 scope update: this plan is paused before remote Task 3. Continue only local development and local verification; do not transfer/apply its patch or restart any remote service unless the user explicitly reauthorizes remote operations in a later request.
- Use `PROJECT_ROADMAP.md` as the authoritative task source and do not mark the Guangdong map task complete without browser acceptance evidence.
- Sync only the minimal data-center API compatibility implementation; do not sync map frontend files, GeoJSON, export center, research-library code, build artifacts, diagnostics, `.test-space`, or configuration secrets.
- Do not run DDL, DML, migrations, materialized-view refreshes, ad-hoc write SQL, or database configuration changes.
- Do not commit, merge, reset, clean, push, deploy to production, modify task definitions, change public networking, or touch the existing 8000 service.
- Preserve the five user-approved server diagnostic files exactly as they are.
- Only restart the existing `Employ26-v0.3-API` task after verifying the task path, service command, worktree, PID, and `127.0.0.1:8010` ownership.
- Keep credentials out of commands captured in plans, patches, logs, documents, and reports.
- A city omitted by the Top N source remains “暂无数据”, not zero; it is a frontend interpretation boundary and is not altered by this API sync.
- 2026-08-17 amendment: whole-file copies of local data-center candidates are prohibited. Task 2 may create only derived minimal compatibility artifacts for the two target public paths after confirming server FastAPI/Pydantic v2, `research_registry` interface/hash, `db.fetch_rows(sql, params)` signature, the five diagnostic files, and 8010 PID command-line ownership.

---

## File Structure and Ownership

| Path | Role in this plan | Allowed action |
|---|---|---|
| `PROJECT_ROADMAP.md` | Current task authority and completion gate | Read first; update status only after actual verification. |
| `backend/app.py` | FastAPI router registration | Include only the lines strictly needed to register `data_center.router`, if absent on the server. |
| `backend/routers/data_center.py` | Public data-center capability/query handlers | Include only pre-existing registered-query handler behavior needed by the two target endpoints; exclude frozen-source, export, or analysis-block additions. |
| `backend/query_contracts.py`, `backend/query_registry.py`, `backend/query_execution.py` | Possible direct API dependencies | Transfer only when the server preflight proves a target import, request/response type, or plan resolver is missing/incompatible. |
| `backend/tests/test_data_center_router.py` | Contract test source | Use as the local behavior reference; transfer only a server-compatible, target-only test when its dependencies are already present. |
| `docs/superpowers/specs/2026-08-17-controlled-data-center-api-sync-design.md` | Approved scope | Read-only design authority. |
| `docs/superpowers/plans/2026-08-17-controlled-data-center-api-sync.md` | This execution plan | Update checkboxes while executing. |
| `docs/CHANGELOG.md`, `TEST_REPORT.md`, `PROJECT_ROADMAP.md` | Evidence and completion state | Update with actual results only; keep map task open if browser acceptance is not executed. |

The remote worktree target is `D:\PythonProjects\EmployDashboard-research-workbench-v0.3`. The only permitted remote runtime endpoint is the existing loopback service at `127.0.0.1:8010`.

---

### Task 1: Establish immutable preflight evidence and isolate the exact compatibility delta

**Files:**
- Read: `PROJECT_ROADMAP.md`
- Read: `backend/app.py`, `backend/routers/data_center.py`, `backend/query_contracts.py`, `backend/query_registry.py`, `backend/query_execution.py`, `backend/tests/test_data_center_router.py`
- Read on server: matching paths in `D:\PythonProjects\EmployDashboard-research-workbench-v0.3`
- Create outside repositories: one timestamped, single-file preflight transcript and one JSON-free checksum manifest in a dedicated temporary directory

**Consumes:** The approved design and this plan.

**Produces:** A reviewed list named `data-center-api-compatibility-manifest.txt` with exact source/destination SHA-256 values, branch and worktree states, and an allow-list of changed paths.

- [ ] **Step 1: Re-read route-map authority and design boundaries.**

  Run locally from the project root:

  ```powershell
  Get-Content -Raw PROJECT_ROADMAP.md
  Get-Content -Raw docs/superpowers/specs/2026-08-17-controlled-data-center-api-sync-design.md
  ```

  Expected: the current task remains Guangdong map; the design lists exactly two required public paths and excludes frontend/map/export/research-library scope.

- [ ] **Step 2: Capture local candidate implementation hashes and check its tests before transfer.**

  Run only for the candidate source set:

  ```powershell
  $candidates = @(
    'backend/app.py',
    'backend/routers/data_center.py',
    'backend/query_contracts.py',
    'backend/query_registry.py',
    'backend/query_execution.py',
    'backend/tests/test_data_center_router.py'
  )
  $candidates | Where-Object { Test-Path -LiteralPath $_ } |
    Get-FileHash -Algorithm SHA256 |
    Format-Table Path,Hash -AutoSize
  ```

  Then run the target-only local test:

  ```powershell
  Set-Location backend
  python -m unittest tests.test_data_center_router -v
  ```

  Expected: hash rows for existing local files; all target route tests pass. If the test fails, stop and report without remote activity.

- [ ] **Step 3: Perform server-only preflight; do not alter state.**

  Over the approved SSH route, run one remote PowerShell command that only reads:

  ```powershell
  $root = 'D:\PythonProjects\EmployDashboard-research-workbench-v0.3'
  Set-Location -LiteralPath $root
  git branch --show-current
  git status --short
  git rev-parse --show-toplevel
  Get-FileHash -Algorithm SHA256 @(
    "$root\backend\app.py",
    "$root\backend\routers\data_center.py",
    "$root\backend\query_contracts.py",
    "$root\backend\query_registry.py",
    "$root\backend\query_execution.py"
  ) | Format-Table Path,Hash -AutoSize
  Get-ScheduledTask -TaskName 'Employ26-v0.3-API' |
    Select-Object TaskName,State,TaskPath
  Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort 8010 -ErrorAction SilentlyContinue |
    Select-Object LocalAddress,LocalPort,State,OwningProcess
  ```

  Expected: exact target root; existing task is present; no unexpected file modifications beyond the five approved diagnostics; 8010 ownership is observable. If an unexpected dirty tracked file, missing target root, wrong branch, or unknown listener is found, stop and request direction.

- [ ] **Step 4: Create the allow-list manifest and explicitly reject mixed-scope edits.**

  For each line difference in the candidates, classify it using this table before any patch is created:

  | Difference category | Allowed |
  |---|---|
  | Router import and `include_router(data_center.router)` needed for target paths | Yes |
  | `capabilities` catalog handler using registered plans | Yes |
  | `query` handler that accepts only `DashboardQueryRequest` and calls `resolve_plan` | Yes |
  | Registered query request/response model field needed by the two target routes | Yes |
  | Frozen source identifier/store, export route/store, research analysis block/store | No |
  | Any database DSN, password, `.env`, task, port, or network change | No |

  Expected: each included hunk has a source path, server path, source SHA-256, destination SHA-256, and one-sentence contract reason. Any hunk in a “No” category is absent from the manifest.

- [ ] **Step 5: Review the manifest before transmission.**

  Run:

  ```powershell
  Get-Content -Raw $manifestPath
  Select-String -Path $manifestPath -Pattern 'export|frozen|analysis|password|secret|\.env|node_modules|\.next|geojson' -CaseSensitive:$false
  ```

  Expected: the second command has no included-file hits. If it finds any included mixed-scope path, remove it from the candidate set and repeat Step 4.

### Task 2: Generate a reversible, checksum-bound, target-only patch

**Files:**
- Create outside repositories: `data-center-api-compatibility.patch`, `data-center-api-compatibility.reverse.patch`, `data-center-api-compatibility.manifest.txt`
- Read: only allow-listed local source paths from Task 1

**Consumes:** The allow-list manifest from Task 1 and the 2026-08-17 user-confirmed derivative-artifact amendment.

**Produces:** A forward patch and reverse patch that touch only approved backend target paths, with SHA-256 recorded before transfer.

- [ ] **Step 1: Re-run the five amended read-only compatibility gates before artifact creation.**

  On the server, retrieve only safe summaries required to decide compatibility:

  ```text
  FastAPI and Pydantic major/minor versions
  SHA-256 plus public class/constant names from research_registry.py
  db.fetch_rows positional parameter names/count, without database configuration
  git status --short showing exactly the five approved untracked diagnostics
  PID 40016 command line, working directory, 127.0.0.1:8010 ownership, and existing task action
  ```

  Expected: Pydantic v2 contract API is supported; the registry exposes the fields used by the minimal catalog; `fetch_rows` accepts exactly `(sql, params)`; no unexpected worktree file or listener is present. Any mismatch stops the task before any source or patch artifact is created.

- [ ] **Step 2: Write the expected endpoint contract as a patch gate.**

  The pre-application test condition is:

  ```text
  GET  /api/data-center/capabilities  → 200 and a JSON capability catalog
  POST /api/data-center/query         → 200 only for a registered DashboardQueryRequest
  POST /api/data-center/query         → 400 or 422 for unsupported public input
  ```

  Expected: no raw SQL input, physical table/view name, DSN, or database credential appears in either public API request.

- [ ] **Step 3: Derive the minimal compatibility source from approved behavior, not from whole files.**

  Create source only in a dedicated temporary server-baseline copy. Its maximum public surface is:

  ```text
  backend/app.py                  — import + include_router(data_center.router) hunk only
  backend/routers/data_center.py  — GET capabilities; POST query; registered plans only
  backend/query_contracts.py      — public request/result/error models; no frozen_source_id
  backend/query_registry.py       — fixed catalog using verified research_registry structures only
  backend/query_execution.py      — calls db.fetch_rows(sql, params) only
  backend/tests/test_data_center_router.py — target route success/rejection assertions only
  ```

  Explicitly omit source stores, export routes/stores, analysis blocks, result mutation, timeout keyword arguments, SQL input fields, DSN/configuration access, and database writes. If an import requires any omitted item, stop rather than adding it.

- [ ] **Step 4: Generate a patch from reviewed derivative hunks only.**

  Create a patch file from the dedicated server-baseline copy and reviewed derivative artifacts; do not copy any local candidate whole file. The patch header must contain only these possible paths:

  ```text
  backend/app.py
  backend/routers/data_center.py
  backend/query_contracts.py
  backend/query_registry.py
  backend/query_execution.py
  backend/tests/test_data_center_router.py
  ```

  Expected: every actual patch path is in the Task 1 allow-list; absent dependencies are not invented.

- [ ] **Step 5: Create and inspect the reversal patch.**

  Run locally:

  ```powershell
  git apply --check data-center-api-compatibility.patch
  git apply --reverse --check data-center-api-compatibility.patch
  git apply --numstat data-center-api-compatibility.patch
  Get-FileHash -Algorithm SHA256 data-center-api-compatibility.patch
  ```

  Expected: the forward and reverse checks both succeed against a temporary copy matching the server preflight baseline; numstat contains only allowed paths. If the local worktree differs from the server baseline, use a dedicated temporary copy for these two checks and do not apply the patch to the current dirty local worktree.

- [ ] **Step 6: Produce a reverse patch bound to the forward patch.**

  Create `data-center-api-compatibility.reverse.patch` using the exact inverse of the reviewed forward hunks. Record its SHA-256 and the original server target hashes alongside the forward patch hash in the manifest.

  Expected: applying the forward patch then the reverse patch in the dedicated temporary copy restores each target file to its recorded server SHA-256.

- [ ] **Step 7: Apply target tests to a temporary server-baseline copy.**

  In the dedicated temporary copy, run:

  ```powershell
  Set-Location backend
  python -m unittest tests.test_data_center_router -v
  python -m compileall -q app.py routers/data_center.py query_contracts.py query_registry.py query_execution.py
  ```

  Expected: route tests pass and compilation has no output. If the server baseline lacks a transferred test dependency, do not broaden scope; retain the response-contract runtime test in Task 4 and report the missing nonessential test dependency.

### Task 3: Transfer and apply the minimal patch to the server isolation worktree

**Files:**
- Transfer temporarily outside server repository: exact Task 2 patch, reverse patch, manifest
- Modify on server only: Task 1 allow-listed backend files
- Preserve: every other server file, including the five approved diagnostics

**Consumes:** SHA-256-verified forward/reverse patches and manifest.

**Produces:** Server target files whose SHA-256 values match the approved forward patch result, with no other worktree changes.

- [ ] **Step 1: Transfer the three explicit artifacts to one remote temporary directory.**

  Use the approved SSH/SCP route. Create a unique non-repository temporary directory with a fully resolved path. Transfer only:

  ```text
  data-center-api-compatibility.patch
  data-center-api-compatibility.reverse.patch
  data-center-api-compatibility.manifest.txt
  ```

  Expected: no repository directory, source tree, build output, or secret/configuration file is transferred.

- [ ] **Step 2: Verify remote artifact hashes and worktree still matches preflight.**

  Before application, run read-only checks:

  ```powershell
  Get-FileHash -Algorithm SHA256 $forwardPatch, $reversePatch, $manifest
  Set-Location -LiteralPath 'D:\PythonProjects\EmployDashboard-research-workbench-v0.3'
  git status --short
  Get-FileHash -Algorithm SHA256 @(
    'backend\app.py',
    'backend\routers\data_center.py',
    'backend\query_contracts.py',
    'backend\query_registry.py',
    'backend\query_execution.py'
  )
  ```

  Expected: hashes equal the manifest and tracked working state still equals the approved preflight state. If not, do not apply the patch and delete only the resolved temporary artifact directory.

- [ ] **Step 3: Dry-run then apply the patch.**

  In the server isolation worktree:

  ```powershell
  git apply --check $forwardPatch
  git apply --whitespace=error $forwardPatch
  git diff --check
  git diff --name-only
  ```

  Expected: both apply checks succeed; `git diff --name-only` lists only allow-listed paths. If an unlisted path appears, immediately apply the verified reverse patch only if all changed-file hashes and patch ownership still match; otherwise stop and report without further changes.

- [ ] **Step 4: Verify post-apply integrity and source-level contract presence.**

  Run:

  ```powershell
  Get-FileHash -Algorithm SHA256 @(
    'backend\app.py',
    'backend\routers\data_center.py',
    'backend\query_contracts.py',
    'backend\query_registry.py',
    'backend\query_execution.py'
  )
  Select-String -Path 'backend\app.py','backend\routers\data_center.py' -Pattern '/api/data-center|data_center.router|capabilities|def query'
  ```

  Expected: only manifest-listed files changed; source includes router registration and both target handler names. Hashes are appended to the execution evidence.

### Task 4: Restart only the confirmed isolated API service and verify the live contract

**Files:**
- Read on server: existing `Employ26-v0.3-API` scheduled-task action, service script, active listener/process metadata
- Modify at runtime: only the existing isolated API process on `127.0.0.1:8010`
- Update locally after actual results: `TEST_REPORT.md`, `docs/CHANGELOG.md`, `PROJECT_ROADMAP.md`, this plan’s checkboxes

**Consumes:** A correctly applied patch from Task 3 and the pre-existing server task.

**Produces:** A live `127.0.0.1:8010` API with both target paths, plus documented evidence and no false map-completion claim.

- [ ] **Step 1: Verify service ownership before restart.**

  Run server read-only checks:

  ```powershell
  $task = Get-ScheduledTask -TaskName 'Employ26-v0.3-API'
  $task.Actions | Format-List Execute,Arguments,WorkingDirectory
  Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort 8010 -ErrorAction SilentlyContinue |
    Select-Object LocalAddress,LocalPort,State,OwningProcess
  ```

  Then obtain the listener PID’s command line and confirm it originates from `D:\PythonProjects\EmployDashboard-research-workbench-v0.3\backend` and uses `127.0.0.1:8010`.

  Expected: exact existing task and isolated worktree match. If the task definition, command, listener PID, port, or worktree differs, do not restart and report the discrepancy.

- [ ] **Step 2: Restart via the existing task only.**

  When Step 1 matches, run:

  ```powershell
  Stop-ScheduledTask -TaskName 'Employ26-v0.3-API'
  Start-ScheduledTask -TaskName 'Employ26-v0.3-API'
  ```

  Expected: the existing task reports Running and a process owned by the expected task listens only at `127.0.0.1:8010`. Do not terminate any process directly; do not touch port 8000.

- [ ] **Step 3: Verify health, OpenAPI, and the two target routes.**

  Run from the server loopback only:

  ```powershell
  Invoke-RestMethod http://127.0.0.1:8010/api/health
  $openapi = Invoke-RestMethod http://127.0.0.1:8010/openapi.json
  $openapi.paths.PSObject.Properties.Name | Sort-Object
  Invoke-RestMethod http://127.0.0.1:8010/api/data-center/capabilities
  ```

  Expected: health succeeds; OpenAPI lists both `/api/data-center/capabilities` and `/api/data-center/query`; catalog returns only public capability metadata. Do not print a database DSN, SQL, credentials, or full recruiting rows.

- [ ] **Step 4: Execute one registered city Top N request and check its public response shape.**

  Use the catalog-returned `jobs_records_by_standard_city_top` capability to construct its registered `DashboardQueryRequest`, post it to `/api/data-center/query`, then record only:

  ```text
  HTTP status
  board_id, metric_id, correlation_id
  count(table_data)
  city_code and numeric value for returned rows
  absence of SQL/source_view/DSN/credential keys
  ```

  Expected: HTTP 200; every returned row is from the registered plan; no physical SQL or sensitive configuration appears. This is a data read through the registered query path only.

- [ ] **Step 5: Apply recovery only when a verified restart or contract failure occurs.**

  If the endpoint tests fail and the Task 3 patch/file hashes are still exact, stop the same scheduled task, run `git apply --check $reversePatch`, apply the reverse patch, and start the same task again. Then rerun Steps 1–3.

  Expected: the service returns to the pre-sync route state without affecting 8000, other files, task definitions, or the database. If reverse validation fails, stop and report; do not use reset, clean, repository copy, or directory deletion.

- [ ] **Step 6: Record results without closing the map task prematurely.**

  Update:

  ```text
  TEST_REPORT.md
  docs/CHANGELOG.md
  PROJECT_ROADMAP.md
  docs/superpowers/plans/2026-08-17-controlled-data-center-api-sync.md
  ```

  Required report facts: actual patch file hashes; exact changed-path allow-list; service task/port ownership; health/OpenAPI/capability/query results; unchanged database/task/8000 boundaries; and whether recovery ran. Keep the Guangdong map task unchecked unless browser multi-viewport acceptance has separately been completed and recorded.

## Plan Self-Review

- **Spec coverage:** Tasks 1–4 respectively cover preflight/scope, reversible artifact generation, integrity-controlled remote application, and service/runtime validation/recovery. Database, production, network, Git, and map-completion exclusions are repeated in Global Constraints and evidenced in Task 4.
- **Placeholder scan:** The plan has no `TODO`, `TBD`, “implement later”, or unspecified test step. Dynamic source dependency selection is bounded by an explicit allow-list and a mandatory stop condition.
- **Consistency:** The forward artifact is named `data-center-api-compatibility.patch`; its reverse is `data-center-api-compatibility.reverse.patch`; both are consumed by Tasks 3 and 4. Target runtime is consistently `127.0.0.1:8010`; existing task is consistently `Employ26-v0.3-API`.
