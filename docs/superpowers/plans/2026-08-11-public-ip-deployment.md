# Employ26 v0.3 Public IP Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将已通过真实只读数据核验的 Employ26 v0.3 持久化运行在业务服务器，并通过跳板机 `https://8.163.93.151/` 提供受信任 HTTPS、Caddy 外层 Basic Auth 和最小公网端口保护的试运行入口。

**Architecture:** 业务服务器继续仅在回环地址运行 PostgreSQL 18、旧 API 8000、v0.3 API 8010 与 Next.js 8765；新增独立反向 SSH Web 隧道，把跳板机回环 `127.0.0.1:28765` 转到业务服务器 `127.0.0.1:8765`。跳板机固定 Caddy v2.11.4，只监听公网 80／443，使用 Let’s Encrypt `shortlived` IP 证书和 Basic Auth 后再代理到 28765。部署代码先以 Node 内置测试和无第三方依赖的 PowerShell 测试框架完成红灯—绿灯，再逐层注册服务／任务、验证、切换和回滚。

**Tech Stack:** Windows Server 2019、Windows PowerShell 5.1、OpenSSH、Windows Task Scheduler、PostgreSQL 18 `pg_ctl`、Python 3.13.9、FastAPI/Uvicorn、Node 24.15.0、npm 11.12.1、Next.js 16.2.9、React 19.2.4、Caddy 2.11.4、Let’s Encrypt ACME `shortlived` profile。

**Approved design:** [`DEPLOY-001 / SEC-001 / OPS-001`](<../specs/2026-08-11 《Employ26 v0.3 公网原始 IP 持久化部署设计》-public-ip-deployment-design.md>)。

## Global Constraints

- 本地正式仓库固定为 `C:\Users\AUS-Babe\Desktop\华南原神大学.monster\EmployDashboard-research-workbench-v0.3`，分支固定为 `feat/research-workbench-v1`。
- 业务服务器正式隔离仓库固定为 `D:\PythonProjects\EmployDashboard-research-workbench-v0.3`，运行目录固定为 `D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime`。
- 跳板机专用运行根固定为 `C:\ProgramData\Employ26`；业务服务器专用部署状态根固定为 `D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime\deployment`。
- 不修改 `Employ26-redesign-prototype`、旧正式目录 `D:\PythonProjects\EmployDashboard`、旧 API 8000 或现有 `TargetB-ReverseSsh-Auto`／22022 管理隧道。
- 不向未知远端 push，不合并主分支，不强推，不使用 `git reset --hard`，不覆盖式复制正式目录。
- 数据库只允许连接 `Employ26`；禁止连接或修改 `eps`，禁止 DDL、DML、迁移、初始化、临时表、账号变更和物化视图刷新。
- PostgreSQL 切换前后都必须证明 `default_transaction_read_only=on` 与 `transaction_read_only=on`；任一为 `off` 立即停止并回滚。
- 公网仅新增 80／443；5432、8000、8010、8765、22022、28765 必须保持公网不可达。
- 用户名固定为 `employ26`；明文公网密码不得进入 Git、服务器、命令行、环境变量、日志或聊天回复。服务器只接收 BCrypt 哈希。
- 明文凭据只允许短暂保存到正式仓库外的 `C:\Users\AUS-Babe\Desktop\华南原神大学.monster\.employ26-private`，ACL 只允许当前 Windows 用户；用户确认保存后再单独删除。
- 所有测试 fixture 使用假 BCrypt 哈希，不得使用实际凭据、数据库 URL、Cookie、完整招聘明细或人工研判正文。
- 任何停止动作前必须同时核对 PID、可执行文件、绝对命令行、监听地址／端口、工作目录和任务／服务所有权；只按端口或进程名停止是计划违规。
- 业务服务器或跳板机整机重启不包含在一般部署授权内。只有用户再次明确同意后，才执行 Task 16 的整机重启分支。
- Caddy 固定为 `v2.11.4`，发布时间 `2026-06-03`，官方 Windows AMD64 包为 `caddy_2.11.4_windows_amd64.zip`。
- 官方发布校验文件提供 SHA-512；固定值为 `cd5ccfd86a4b40732cf715890d0dca5bf3f63adefec5a7914de85adf240c60ce7e5d2791631b88ef9758e46b23bb1730e020b9c5d696889740b284ffd4788e35`。实施必须用 `Get-FileHash -Algorithm SHA512`，不得把 SHA-512 截短或误写为 SHA-256。
- Caddy 先用 Let’s Encrypt staging，再用 production；IP 证书必须显式使用 `profile shortlived`。staging 失败时不降级为自签名、忽略证书警告或明文高位端口。
- 证书不足 72 小时为 warning，不足 24 小时为 critical；上线前必须证明自动管理链路在运行，不能依赖人工每六天更新。
- 健康检查每 60 秒运行；连续 3 次失败才恢复；同一组件恢复间隔至少 5 分钟；30 分钟内超过 3 次恢复时停止自动重启并进入人工诊断。
- 自动恢复只作用于故障层，不得执行 Git 更新、依赖安装、数据库写入或跨层无差别重启。
- 日志只保存到解析后仍位于专用根目录的路径，默认保留 14 天；日志不得记录 Authorization、Cookie、数据库秘密、完整记录、导出内容或人工研判正文。
- 未完成公网 HTTPS、认证、真实查询、内部端口隔离、浏览器、多视口、恢复、回滚和文档证据前，只能称为“部署进行中”或“受保护试运行入口”。

## Fixed names, ports, and paths

| Object | Exact value |
|---|---|
| PostgreSQL service | `Employ26-PostgreSQL18` |
| API task | `Employ26-v0.3-API` |
| Web task | `Employ26-v0.3-Web` |
| Web tunnel task | `Employ26-v0.3-WebTunnel` |
| Internal health task | `Employ26-v0.3-Health` |
| Caddy task | `Employ26-v0.3-Caddy` |
| Public health task | `Employ26-v0.3-PublicHealth` |
| Database | `Employ26` on `127.0.0.1:5432` |
| Old API | `127.0.0.1:8000`, preserve |
| v0.3 API | `127.0.0.1:8010` |
| v0.3 Web | `127.0.0.1:8765` |
| Management tunnel | jump `127.0.0.1:22022`, preserve |
| Web tunnel | jump `127.0.0.1:28765` → business `127.0.0.1:8765` |
| Public entry | `https://8.163.93.151/` |
| Caddy root | `C:\ProgramData\Employ26\Caddy` |
| Jump config | `C:\ProgramData\Employ26\Config\deployment.json` |
| Business config | `D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime\deployment\config\deployment.json` |

---

### Task 1: Reconfirm the frozen baseline and create an execution evidence shell

**Files:**
- Read: `AGENTS.md`
- Read: `docs/superpowers/specs/2026-08-11 《Employ26 v0.3 公网原始 IP 持久化部署设计》-public-ip-deployment-design.md`
- Read: `docs/verification/2026-08-11_SERVER-TEST-RUNTIME.md`
- Create during execution: `docs/verification/2026-08-11_PUBLIC-IP-DEPLOYMENT.md`
- No business or server changes.

**Interfaces:**
- Consumes the approved design and current branch.
- Produces exact `SOURCE_HEAD`, server baseline facts, redacted task/service exports, and an evidence file containing only executed results.

- [ ] **Step 1: Verify the local source is clean and on the approved branch**

Run:

```powershell
git status --short --branch
git branch --show-current
git rev-parse HEAD
git diff --check
git fsck --no-progress
```

Expected: branch `feat/research-workbench-v1`, no worktree changes, `diff --check` and `fsck` exit 0. Save the hash as `SOURCE_HEAD`. Stop on any difference.

- [ ] **Step 2: Reconfirm the two remote machines read-only**

On the business server and jump host, record hostname, time, OS, free space, listeners, running processes, scheduled tasks and services. Redact command lines containing secrets before writing evidence.

Business server checks:

```powershell
hostname
Get-Date -Format o
Get-PSDrive D | Select-Object Name,Used,Free
Get-NetTCPConnection -State Listen | Where-Object LocalPort -in 5432,8000,8010,8765 | Sort-Object LocalPort
Get-ScheduledTask | Where-Object TaskName -like 'Employ26*' | Select-Object TaskName,State
Get-Service | Where-Object Name -like 'Employ26*' | Select-Object Name,Status,StartType
```

Jump checks:

```powershell
hostname
Get-Date -Format o
Get-PSDrive C | Select-Object Name,Used,Free
Get-NetTCPConnection -State Listen | Where-Object LocalPort -in 80,443,22022,28765 | Sort-Object LocalPort
Get-ScheduledTask | Where-Object TaskName -like 'Employ26*' | Select-Object TaskName,State
```

Expected: observed facts still match the design. Stop if 80／443／28765 has an unknown owner, if 22022 is not loopback, or if the old 8000 owner changed unexpectedly.

- [ ] **Step 3: Create the evidence shell without claiming outcomes**

Create `docs/verification/2026-08-11_PUBLIC-IP-DEPLOYMENT.md` with sections for baseline, local tests, server sync, PostgreSQL, API, Web, tunnel, Caddy staging, Caddy production, authentication, external port scan, browser matrix, recovery, rollback, credential handoff, executed commands and remaining blockers. Every section starts as `未执行` rather than `通过`.

- [ ] **Step 4: Commit only the evidence shell**

```powershell
git add docs/verification/2026-08-11_PUBLIC-IP-DEPLOYMENT.md
git diff --cached --check
git commit -m "docs(DEPLOY-001): 建立公网部署验证账本"
```

---

### Task 2: Make deployment wording truthful with a Node red-green cycle

**Files:**
- Create: `frontend/lib/deployment-copy.mjs`
- Create: `frontend/lib/deployment-copy.test.mjs`
- Modify: `frontend/components/environment-banner.tsx`
- Modify: `frontend/app/maintenance/page.tsx`
- Modify: `frontend/package.json`

**Interfaces:**
- `getDeploymentCopy(mode: string | undefined)` returns immutable banner and maintenance copy.
- Build input: `NEXT_PUBLIC_EMPLOY26_DEPLOYMENT_MODE=protected-public-ip`.
- Default mode remains accurate for local or protected internal testing.

- [ ] **Step 1: Write the failing deployment-copy test**

Create `frontend/lib/deployment-copy.test.mjs`:

```js
import test from "node:test";
import assert from "node:assert/strict";
import { getDeploymentCopy } from "./deployment-copy.mjs";

test("protected public IP mode names outer protection without claiming app auth", () => {
  const copy = getDeploymentCopy("protected-public-ip");
  assert.equal(copy.bannerTitle, "公网受保护试运行 · 应用内身份认证尚未启用");
  assert.match(copy.bannerDetail, /Caddy 外层认证/);
  assert.match(copy.authDetail, /不是应用内账号或角色授权/);
  assert.doesNotMatch(JSON.stringify(copy), /尚未部署|服务器真实闭环未验证|本地尚未连接核验/);
});

test("unknown mode falls back to the conservative local-test wording", () => {
  const copy = getDeploymentCopy("unexpected");
  assert.equal(copy.mode, "local-test");
  assert.match(copy.bannerTitle, /测试环境/);
  assert.match(copy.authTitle, /应用内身份认证未启用/);
});
```

Add `"test:deployment": "node --test lib/deployment-copy.test.mjs"` to `frontend/package.json`, then run:

```powershell
Set-Location frontend
npm.cmd run test:deployment
```

Expected red: `ERR_MODULE_NOT_FOUND` for `deployment-copy.mjs`.

- [ ] **Step 2: Add the minimum pure copy module**

Create `frontend/lib/deployment-copy.mjs` with exactly two modes, `local-test` and `protected-public-ip`; return a frozen object and fall back to `local-test` for missing or unknown values. The protected mode must include:

```js
bannerTitle: "公网受保护试运行 · 应用内身份认证尚未启用"
bannerDetail: "当前入口使用受信任 HTTPS 与 Caddy 外层认证；应用内账号、角色授权和正式下载授权尚未启用"
queryTitle: "只读研究查询已通过服务器真实数据核验"
dataTitle: "Employ26 只读分析副本"
versionTitle: "Employ26 v0.3 · protected-public-ip"
authTitle: "Caddy 外层认证已启用"
authDetail: "这不是应用内账号或角色授权；维护中心仍是实施状态说明，不是实时监控"
```

Update the banner and maintenance page to call `getDeploymentCopy(process.env.NEXT_PUBLIC_EMPLOY26_DEPLOYMENT_MODE)`. Do not add client state or runtime network calls.

- [ ] **Step 3: Run the focused green test and static checks**

```powershell
Set-Location frontend
npm.cmd run test:deployment
npx.cmd tsc --noEmit
npm.cmd run lint -- components/environment-banner.tsx app/maintenance/page.tsx lib/deployment-copy.mjs lib/deployment-copy.test.mjs
```

Expected: two Node tests pass, TypeScript exits 0, target ESLint exits 0.

- [ ] **Step 4: Commit the truthful deployment copy**

```powershell
git add frontend/package.json frontend/lib/deployment-copy.mjs frontend/lib/deployment-copy.test.mjs frontend/components/environment-banner.tsx frontend/app/maintenance/page.tsx
git diff --cached --check
git commit -m "fix(DEPLOY-001): 对齐公网试运行状态文案"
```

---

### Task 3: Build a dependency-free PowerShell test harness and strict configuration contract

**Files:**
- Create: `deploy/windows/tests/TestHarness.ps1`
- Create: `deploy/windows/tests/Invoke-All.ps1`
- Create: `deploy/windows/tests/Config.Tests.ps1`
- Create: `deploy/windows/config/deployment.example.json`
- Create: `deploy/windows/modules/Employ26.Deployment/Employ26.Deployment.psd1`
- Create: `deploy/windows/modules/Employ26.Deployment/Employ26.Deployment.psm1`

**Interfaces:**
- `Import-Employ26Config -Path 'D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime\deployment\config\deployment.json'` returns a validated config object or throws before mutation.
- `Assert-Employ26Config` enforces exact ports, loopback addresses, task names, roots, thresholds and no secret values.
- Tests run on Windows PowerShell 5.1 without Pester or external modules.

- [ ] **Step 1: Add the minimal test harness**

`TestHarness.ps1` must expose `Describe`, `It`, `Assert-Equal`, `Assert-True`, `Assert-False`, `Assert-Match`, `Assert-Throws`, and `Complete-TestRun`. Each test prints `PASS` or `FAIL`; `Complete-TestRun` exits 1 if any test failed. `Invoke-All.ps1` starts each `*.Tests.ps1` in a fresh `powershell.exe -NoProfile -ExecutionPolicy Bypass` process and returns nonzero if one suite fails.

- [ ] **Step 2: Write failing config contract tests**

Tests must prove that a valid fixture loads and each of these mutations throws:

- database name changes from `Employ26`;
- API, Web, DB or tunnel address changes from loopback;
- any fixed port or task/service name changes;
- deployment mode differs from `protected-public-ip`;
- retention differs from 14 days;
- health interval differs from 60 seconds;
- recovery thresholds differ from 3 failures, 5-minute cooldown and 3 recoveries in 30 minutes;
- config contains properties matching `password`, `secret`, `token`, `cookie`, `authorization`, or a database URL;
- a runtime or log path resolves outside its approved dedicated root;
- Caddy version, URL or SHA-512 differs from the fixed release fact.

Run:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\Config.Tests.ps1
```

Expected red: `Import-Employ26Config` is not recognized.

- [ ] **Step 3: Add the exact non-secret example configuration**

`deployment.example.json` contains schema version 1, fixed names/ports/paths, Caddy metadata, certificate thresholds, health thresholds and log retention. It contains `basicAuthHashPath`, never a hash or plaintext password. It contains separate `businessServer` and `jumpHost` sections and uses only absolute paths.

- [ ] **Step 4: Implement strict validation and get green**

The module must use `ConvertFrom-Json`, reject unknown top-level properties, resolve paths with `[IO.Path]::GetFullPath`, compare with case-insensitive approved roots plus a directory separator, and throw descriptive Chinese messages before any file or system mutation.

Run:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\Config.Tests.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\Invoke-All.ps1
```

Expected: all config tests pass and aggregate exit code is 0.

- [ ] **Step 5: Commit the harness and config contract**

```powershell
git add deploy/windows/tests deploy/windows/config deploy/windows/modules
git diff --cached --check
git commit -m "test(OPS-001): 建立部署配置安全契约"
```

---

### Task 4: Test process ownership and scheduled-task specifications before registration

**Files:**
- Create: `deploy/windows/tests/Ownership.Tests.ps1`
- Create: `deploy/windows/tests/TaskSpec.Tests.ps1`
- Modify: `deploy/windows/modules/Employ26.Deployment/Employ26.Deployment.psd1`
- Modify: `deploy/windows/modules/Employ26.Deployment/Employ26.Deployment.psm1`

**Interfaces:**
- `Test-Employ26ProcessOwnership -Observed $observedProcess -Expected $expectedProcess` accepts two validated `[pscustomobject]` values and returns a structured match result; it does not stop a process.
- `New-Employ26TaskSpec -Component API|Web|WebTunnel|Health|Caddy|PublicHealth` returns a declarative task specification; it does not register a task.

- [ ] **Step 1: Write failing ownership tests**

Use synthetic objects only. A match requires exact PID, normalized executable path, required command-line tokens, loopback listener, fixed port and owning task name. Tests must reject a changed executable, missing absolute repo path, wildcard listener, changed port, missing task owner and an empty command line.

Run the suite and expect red because the function does not exist.

- [ ] **Step 2: Implement ownership as a pure comparison**

Return `{ IsMatch, Differences[] }`; never call `Stop-Process`. Normalize paths without resolving nonexistent fixture files. Command tokens are compared as literal substrings, not regex supplied from config.

- [ ] **Step 3: Write failing task-spec tests**

Assert exact task names, SYSTEM principal, highest run level, boot trigger, direct foreground wrapper, zero execution time limit, `IgnoreNew`, three task-level restart attempts at five-minute intervals, and no password-bearing arguments. Health tasks also receive a one-minute repetition trigger.

- [ ] **Step 4: Implement declarative task specs and get green**

The module returns plain objects. Registration remains outside the module until Task 7. Run:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\Ownership.Tests.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\TaskSpec.Tests.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\Invoke-All.ps1
```

- [ ] **Step 5: Commit**

```powershell
git add deploy/windows
git diff --cached --check
git commit -m "feat(OPS-001): 固化进程所有权与任务规格"
```

---

### Task 5: Render Caddy and create credentials without leaking plaintext

**Files:**
- Create: `deploy/windows/tests/Caddy.Tests.ps1`
- Create: `deploy/windows/tests/Credential.Tests.ps1`
- Create: `deploy/windows/local/New-PublicCredential.ps1`
- Modify: `deploy/windows/modules/Employ26.Deployment/Employ26.Deployment.psd1`
- Modify: `deploy/windows/modules/Employ26.Deployment/Employ26.Deployment.psm1`

**Interfaces:**
- `New-Employ26Caddyfile -Config $config -BcryptHash $fakeHash -AcmeEnvironment staging -EnableHsts $false` returns text only; production uses `-AcmeEnvironment production` and changes HSTS only through `$true` or `$false`.
- `New-Employ26RandomPassword -Length 24` uses a 64-character alphabet and a cryptographic RNG, providing 144 bits of entropy.
- Local credential script writes plaintext only under the approved private root and writes a separate hash transfer file.

- [ ] **Step 1: Write the failing Caddy renderer tests**

Use the fake hash `$2a$14$012345678901234567890u12345678901234567890123456789012`. Assert that staging output contains:

- `https://8.163.93.151`;
- Let’s Encrypt staging directory;
- `profile shortlived`;
- a `route` containing `basic_auth` before `reverse_proxy`;
- username `employ26` and only the fake hash;
- upstream `127.0.0.1:28765`;
- `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `X-Robots-Tag`;
- a generic 503 error body with no internal path or port;
- dedicated Caddy log path;
- no HSTS in staging.

Production with `EnableHsts=$false` must use the production ACME directory but still omit HSTS. Production with `EnableHsts=$true` must add `Strict-Transport-Security` without `includeSubDomains`. Invalid bcrypt syntax, plaintext-like values or non-fixed IP must throw.

Expected red: renderer not found.

- [ ] **Step 2: Implement the pure renderer and pass focused tests**

Do not invoke Caddy in the renderer. Escape only fixed values and validated hash. Keep Caddy access logging at its default redaction behavior and never add request-header logging. The configuration must not trust incoming forwarded headers from arbitrary proxies.

- [ ] **Step 3: Write failing credential tests**

Assert password length 24, membership in the exact 64-character alphabet, two consecutive outputs differ, the function has no `Get-Random` call, and a 23-character request throws. Inspect the local script text to reject `--plaintext`, environment-variable assignment, `Write-Host $password`, and server destination paths for the plaintext file.

- [ ] **Step 4: Implement credential generation**

Use `System.Security.Cryptography.RandomNumberGenerator.Create()` and mask each random byte with `0x3f`. `New-PublicCredential.ps1` must:

1. validate that the output root is exactly the approved private root outside the formal repo;
2. create the directory with inheritance disabled and current-user full control only;
3. generate the password in memory;
4. write username, password, creation time and public URL to the local private file;
5. send the password to a locally verified Caddy process through redirected standard input with no plaintext argument;
6. write only the BCrypt hash to a separate transfer file;
7. clear variables in `finally` and never print the password or hash.

- [ ] **Step 5: Run green tests and commit**

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\Caddy.Tests.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\Credential.Tests.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\Invoke-All.ps1
git add deploy/windows
git diff --cached --check
git commit -m "feat(SEC-001): 安全渲染Caddy与公网凭据"
```

---

### Task 6: Implement the health, certificate and recovery state machine with boundary tests

**Files:**
- Create: `deploy/windows/tests/Health.Tests.ps1`
- Create: `deploy/windows/tests/Certificate.Tests.ps1`
- Create: `deploy/windows/tests/Logging.Tests.ps1`
- Modify: `deploy/windows/modules/Employ26.Deployment/Employ26.Deployment.psd1`
- Modify: `deploy/windows/modules/Employ26.Deployment/Employ26.Deployment.psm1`

**Interfaces:**
- `Get-Employ26RecoveryDecision -State -NowUtc` returns `Healthy`, `RecordFailure`, `Recover`, or `Suppress` and never performs recovery.
- `Get-Employ26CertificateState -NotAfter -NowUtc` returns `Healthy`, `Warning`, or `Critical`.
- `Remove-Employ26ExpiredLog -Root -Path -RetentionDays 14 -WhatIf` rejects paths outside the dedicated root.

- [ ] **Step 1: Write failing recovery tests**

Cover first and second failures, third failure, four-minute cooldown, five-minute boundary, three recoveries in 30 minutes, fourth recovery suppression, recovery older than 30 minutes, and a successful probe resetting consecutive failures. Expected red: functions missing.

- [ ] **Step 2: Implement pure UTC state transitions**

State is JSON-compatible and contains only component name, consecutive failures, last success, last failure and recovery timestamps. Do not store response bodies, URLs with credentials or process command lines.

- [ ] **Step 3: Write and implement certificate threshold tests**

Test 73h=`Healthy`, 72h=`Warning`, 24h=`Critical`, expired=`Critical`. The function must use UTC and return remaining hours.

- [ ] **Step 4: Write and implement bounded log cleanup tests**

Use a temporary fixture root. Prove only files older than 14 days under the resolved root are selected, symlink/reparse paths and sibling-prefix paths are rejected, and `-WhatIf` changes nothing.

- [ ] **Step 5: Run all tests and commit**

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\Invoke-All.ps1
git add deploy/windows
git diff --cached --check
git commit -m "feat(OPS-001): 实现分层健康与冷却恢复规则"
```

---

### Task 7: Add internal-server wrappers, registration and rollback with plan-only tests

**Files:**
- Create: `deploy/windows/tests/InternalScripts.Tests.ps1`
- Create: `deploy/windows/internal/Start-Api.ps1`
- Create: `deploy/windows/internal/Start-Web.ps1`
- Create: `deploy/windows/internal/Start-WebTunnel.ps1`
- Create: `deploy/windows/internal/Register-InternalTasks.ps1`
- Create: `deploy/windows/internal/Register-PostgresService.ps1`
- Create: `deploy/windows/internal/Test-InternalHealth.ps1`
- Create: `deploy/windows/internal/Rollback-Internal.ps1`

**Interfaces:**
- Every mutating script requires `-ConfigPath` and supports `-PlanOnly`; plan-only prints redacted actions and makes no changes.
- Start wrappers remain in the foreground and exit with the child process code.
- Rollback requires exported baseline files and exact ownership matches.

- [ ] **Step 1: Write failing static and plan-only tests**

Tests import the example config and invoke each script with `-PlanOnly`. Assert no service, task, process, ACL or file changes occur. Static checks reject `Stop-Process -Name`, wildcard deletion, `schtasks /delete /f` without an exact name, `git reset`, `GatewayPorts`, port 8000 mutation and management task name usage.

- [ ] **Step 2: Implement API and Web foreground wrappers**

`Start-Api.ps1` sets only the required non-secret runtime variables, changes to the exact `backend` directory, and waits on:

```text
D:\Conda\python.exe D:\PythonProjects\EmployDashboard-research-workbench-v0.3\backend\run.py
```

with `EMPLOYDATA_DASHBOARD_HOST=127.0.0.1` and `EMPLOYDATA_DASHBOARD_PORT=8010`.

`Start-Web.ps1` changes to exact `frontend` and waits on the absolute Next CLI with `start -H 127.0.0.1 -p 8765`. It must reject a build metadata file that does not record `DASHBOARD_API_ORIGIN=http://127.0.0.1:8010` and `NEXT_PUBLIC_EMPLOY26_DEPLOYMENT_MODE=protected-public-ip`.

- [ ] **Step 3: Implement the Web tunnel wrapper**

It invokes the system OpenSSH client in the foreground with:

```text
-NT
-o BatchMode=yes
-o StrictHostKeyChecking=yes
-o UserKnownHostsFile=D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime\deployment\ssh\known_hosts
-o ExitOnForwardFailure=yes
-o ConnectTimeout=20
-o ServerAliveInterval=15
-o ServerAliveCountMax=3
-i D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime\deployment\ssh\id_ed25519
-R 127.0.0.1:28765:127.0.0.1:8765
Administrator@8.163.93.151
```

No password, `GatewayPorts`, shell command or management key is allowed.

- [ ] **Step 4: Implement task registration and internal health**

Registration exports existing exact-name tasks before replacement, refuses unrelated owners, and creates API, Web, WebTunnel and Health tasks from the declarative specs. `Test-InternalHealth.ps1` checks, in order: `pg_isready`, database name and both read-only flags, API health/OpenAPI/registry v2, Web `/workbench`, Web same-origin registry v2, then the tunnel task state. Recovery applies only to the first failing layer after the state machine returns `Recover`.

- [ ] **Step 5: Implement PostgreSQL service plan and rollback**

`Register-PostgresService.ps1 -PlanOnly` records current `postmaster.pid`, process command line, `pg_controldata`, data ACL, `pg_isready`, old API health and current startup command. Apply mode:

1. registers exact service with official `D:\PostgreSQL\18\pgsql\bin\pg_ctl.exe register` and data directory `D:\PGData`;
2. uses a validated built-in low-privilege service account if the installed PostgreSQL build supports it; otherwise stops and records the account incompatibility instead of silently using a broader account;
3. sets delayed automatic start and bounded service recovery;
4. performs `pg_ctl stop -m fast -w -t 120` only after active export/write tasks are absent;
5. starts the service and validates the database and both read-only flags;
6. if validation fails, stops/disables the new service and uses the captured official `pg_ctl start` command to restore the prior startup mode.

The script must not initialize, copy, delete or change contents of `D:\PGData`.

- [ ] **Step 6: Implement exact rollback**

Rollback disables only exact Employ26 v0.3 tasks whose definitions match the exported baseline and plan, restores prior XML definitions when present, preserves logs and data, and never touches old API or management tunnel. `-PlanOnly` is mandatory before `-Apply`.

- [ ] **Step 7: Run green and commit**

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\InternalScripts.Tests.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\Invoke-All.ps1
git add deploy/windows
git diff --cached --check
git commit -m "feat(OPS-001): 建立业务服务器持久化脚本"
```

---

### Task 8: Add jump-host Caddy installation, task registration, public health and rollback

**Files:**
- Create: `deploy/windows/tests/JumpScripts.Tests.ps1`
- Create: `deploy/windows/jump/Install-Caddy.ps1`
- Create: `deploy/windows/jump/Install-WebTunnelKey.ps1`
- Create: `deploy/windows/jump/Write-CaddyConfig.ps1`
- Create: `deploy/windows/jump/Start-Caddy.ps1`
- Create: `deploy/windows/jump/Register-JumpTasks.ps1`
- Create: `deploy/windows/jump/Test-PublicHealth.ps1`
- Create: `deploy/windows/jump/Rollback-Jump.ps1`

**Interfaces:**
- All mutating scripts require `-ConfigPath`; installation and registration support `-PlanOnly`.
- Caddy binary replacement is atomic and only after SHA-512 and `caddy version` validation.
- Caddy config activation is atomic and only after `caddy validate`.

- [ ] **Step 1: Write failing plan-only tests**

Use temporary roots. Assert official URL and full SHA-512, bounded directories, SYSTEM/Admin-only secret ACL plan, exact task names, staging default, fixed upstream, no plaintext auth input, no automatic upgrade and exact rollback targets. Expected red: scripts do not exist.

- [ ] **Step 2: Implement verified Caddy installation**

Download only:

```text
https://github.com/caddyserver/caddy/releases/download/v2.11.4/caddy_2.11.4_windows_amd64.zip
```

to a new staging directory under `C:\ProgramData\Employ26\Caddy\downloads`. Verify the full SHA-512, expand to a versioned directory, run `caddy.exe version`, then atomically update a `current` directory only when no existing Caddy ownership conflict exists. Preserve the previous working version for rollback. Never execute an unverified download.

- [ ] **Step 3: Implement restricted public-key installation**

Before any edit, record `sshd.exe -V` where supported, export the exact authorized-key file, and validate the server configuration with `sshd.exe -t`. Add one key line identified by the comment `employ26-v0.3-webtunnel` and restrictions:

```text
restrict,port-forwarding,permitlisten="127.0.0.1:28765"
```

If the installed Windows OpenSSH rejects `restrict` or `permitlisten`, stop at this gate; do not add an unrestricted key. After installation, authenticate with the dedicated key and prove only the intended reverse listener can be created.

- [ ] **Step 4: Implement config activation and foreground Caddy wrapper**

`Write-CaddyConfig.ps1` reads only the hash file, renders to a new file, runs `caddy validate --config`, saves the last known good config, then replaces the active config atomically. `Start-Caddy.ps1` runs Caddy in the foreground with fixed config, adapter and data/config directories set for SYSTEM. It never opens an unauthenticated fallback.

- [ ] **Step 5: Implement task registration, public health and rollback**

Register `Employ26-v0.3-Caddy` at boot and `Employ26-v0.3-PublicHealth` every minute. Public health checks local tunnel, local HTTPS/auth result, certificate subject/issuer/expiry and Caddy task state; it applies recovery only to Caddy after the shared state machine permits it. Rollback disables exact Caddy/PublicHealth tasks, restores the last known good config/version, and removes only the authorized-key line matching the recorded fingerprint and comment.

- [ ] **Step 6: Run green and commit**

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\JumpScripts.Tests.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\Invoke-All.ps1
git add deploy/windows
git diff --cached --check
git commit -m "feat(SEC-001): 建立跳板机HTTPS部署脚本"
```

---

### Task 9: Run the complete local verification gate and record the implementation commit

**Files:**
- Modify: `docs/verification/2026-08-11_PUBLIC-IP-DEPLOYMENT.md`
- Modify: `docs/CHANGELOG.md`
- Modify: `docs/v0.3/04-开发记录/2026-08-11_当前进度与后续任务交付说明_v0.3.md`

**Interfaces:**
- Produces one clean, tested local `DEPLOY_SOURCE_HEAD` suitable for Git-bundle transfer.

- [ ] **Step 1: Run all deployment and application tests**

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\Invoke-All.ps1
Set-Location frontend
npm.cmd run test:deployment
npx.cmd tsc --noEmit
npm.cmd run lint
$env:DASHBOARD_API_ORIGIN='http://127.0.0.1:8010'
$env:NEXT_PUBLIC_EMPLOY26_DEPLOYMENT_MODE='protected-public-ip'
npm.cmd run build -- --webpack
Set-Location ..\backend
python -m unittest discover -s tests -v
python -m compileall -q .
Set-Location ..
git diff --check
```

Expected: all PowerShell suites, 2 deployment-copy tests, TypeScript, full ESLint, Webpack build, 15 backend tests, Python compile and diff check pass. Record exact counts and versions; do not reuse earlier output.

- [ ] **Step 2: Run secret and unsafe-operation scans**

```powershell
rg -n --hidden -g '!frontend/node_modules/**' -g '!frontend/.next/**' -g '!docs/superpowers/plans/2026-08-11-public-ip-deployment.md' -e 'BEGIN (RSA|OPENSSH|EC) PRIVATE KEY' -e 'Authorization:[[:space:]]+[^*]' -e 'postgres(ql)?://[^ ]+:[^ ]+@' -e '(password|secret|token)[[:space:]]*[:=][[:space:]]*[^$[:space:]]+' .
rg -n -g 'deploy/windows/**' -e 'git reset --hard' -e 'GatewayPorts=yes' -e 'Stop-Process\s+-Name' -e '0\.0\.0\.0:(5432|8000|8010|8765|22022|28765)' .
```

Expected: no secret match and no forbidden deployment operation. Review any documentation match manually; do not commit real credentials even if a fixture resembles one.

- [ ] **Step 3: Update evidence with local results and commit**

```powershell
git add docs/verification/2026-08-11_PUBLIC-IP-DEPLOYMENT.md docs/CHANGELOG.md docs/v0.3/04-开发记录/2026-08-11_当前进度与后续任务交付说明_v0.3.md
git diff --cached --check
git commit -m "test(DEPLOY-001): 验证本地部署实现门槛"
git status --short --branch
git rev-parse HEAD
```

Expected: clean status. Save the final hash as `DEPLOY_SOURCE_HEAD`.

---

### Task 10: Transfer committed code and re-run server build gates without opening public access

**Files:**
- Temporary local Git bundle outside the repository.
- Temporary business-server Git bundle.
- Fast-forward tracked files in the existing isolated server repository only.

**Interfaces:**
- Consumes clean `DEPLOY_SOURCE_HEAD`.
- Produces a clean server worktree at exactly that hash, with passing tests and a production build still accessible only on loopback.

- [ ] **Step 1: Reconfirm server ancestry and cleanliness**

Run local `git merge-base --is-ancestor SERVER_HEAD DEPLOY_SOURCE_HEAD`; run server branch/status/HEAD checks. Stop if server is dirty or not an ancestor.

- [ ] **Step 2: Transfer via verified Git bundle and fast-forward only**

Create a bundle containing the active branch, run `git bundle verify`, copy with SCP through the approved ProxyJump, fetch into a temporary ref, verify the hash, then `git merge --ff-only`. Delete temporary bundle files only after exact paths are resolved and verified. Do not push.

- [ ] **Step 3: Run server tests and build**

On the business server:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\Invoke-All.ps1
Set-Location frontend
npm.cmd run test:deployment
npx.cmd tsc --noEmit
npm.cmd run lint
$env:DASHBOARD_API_ORIGIN='http://127.0.0.1:8010'
$env:NEXT_PUBLIC_EMPLOY26_DEPLOYMENT_MODE='protected-public-ip'
npm.cmd run build -- --webpack
Set-Content -Encoding UTF8 -Path '.next\employ26-build-metadata.json' -Value '{"apiOrigin":"http://127.0.0.1:8010","deploymentMode":"protected-public-ip"}'
Set-Location ..\backend
D:\Conda\python.exe -m unittest discover -s tests -v
D:\Conda\python.exe -m compileall -q .
```

Expected: fresh passing results. The metadata file is build output under ignored `.next`, not committed.

- [ ] **Step 4: Prove current manual loopback processes still work**

Verify old API 8000, new API 8010, Web 8765, registry v2 and three representative real queries. No task/service changes and no public ports yet.

---

### Task 11: Stage configuration, generate the dedicated key, and run plan-only previews

**Files:**
- Business runtime deployment tree only.
- Jump host `C:\ProgramData\Employ26` tree only.
- Local private credential root outside the formal repository.

**Interfaces:**
- Produces validated non-secret configs, a dedicated Web-tunnel key pair, a local plaintext credential file and hash-only server transfer artifact.

- [ ] **Step 1: Copy and validate non-secret configuration**

Copy `deployment.example.json` to each exact runtime config path and run `Import-Employ26Config`. Do not edit ports or names ad hoc.

- [ ] **Step 2: Generate the Web-tunnel key under SYSTEM-readable ACL**

Generate a new Ed25519 key at the exact dedicated business-server SSH root with comment `employ26-v0.3-webtunnel`. It must not equal or replace the management key. Disable inheritance; grant read to SYSTEM and Administrators only for the private key. Record only the public fingerprint.

- [ ] **Step 3: Download and verify Caddy locally, then generate the public credential**

Verify Caddy v2.11.4 with the fixed SHA-512, run `New-PublicCredential.ps1`, and confirm:

- plaintext exists only in `.employ26-private` with current-user-only ACL;
- the formal repo has no new secret file;
- the transfer artifact contains one BCrypt hash and no plaintext;
- neither password nor hash is printed in evidence.

- [ ] **Step 4: Run every mutating script in plan-only mode**

Run internal registration, PostgreSQL, jump installation, key installation, task registration and both rollback scripts with `-PlanOnly`. Save redacted output. Stop on any path, ownership or task-name divergence.

---

### Task 12: Cut over PostgreSQL to the controlled Windows service

**Files/state:**
- Windows service `Employ26-PostgreSQL18`.
- Existing `D:\PGData`, unchanged contents.
- Redacted pre-change export and recovery command under the deployment evidence root.

**Interfaces:**
- Produces a delayed-auto PostgreSQL service with verified read-only Employ26 connectivity; restores the prior `pg_ctl` startup method on failure.

- [ ] **Step 1: Check the change window**

Confirm no active export jobs, no DDL/DML sessions, no maintenance command, both APIs healthy, and the current postmaster owner matches the captured baseline. Reconfirm free disk space and logs.

- [ ] **Step 2: Apply registration but do not reboot**

Run `Register-PostgresService.ps1 -Apply`. Accept one controlled fast shutdown/start only. Do not restart either Windows host.

- [ ] **Step 3: Validate immediately**

Require service Running, delayed-auto start, recovery settings, loopback-only 5432, `pg_isready`, `current_database()=Employ26`, both read-only flags `on`, old API health, new API health and one representative query.

- [ ] **Step 4: Exercise process-level recovery**

Use `Restart-Service Employ26-PostgreSQL18` once only after the ownership check; validate the complete chain again. This is a service recovery test, not an operating-system reboot.

- [ ] **Step 5: Roll back on any failed invariant**

Run the plan-only rollback, inspect it, then apply exact rollback. Preserve data and logs. Do not proceed to Task 13 until all PostgreSQL invariants pass.

---

### Task 13: Cut over API and Web to persistent scheduled tasks

**Files/state:**
- Scheduled tasks `Employ26-v0.3-API`, `Employ26-v0.3-Web`, `Employ26-v0.3-Health`.
- Existing stale task XML exports retained for audit; stale tasks are not reused.

**Interfaces:**
- Replaces only the identified temporary 8010/8765 processes with SYSTEM boot tasks.

- [ ] **Step 1: Prove SYSTEM can read required files without exposing secrets**

Run one non-network plan probe under SYSTEM context to verify access to the repository, runtime config, `.next`, Python, Node, logs and database config. Do not print database configuration.

- [ ] **Step 2: Register tasks, then replace only owned temporary processes**

Apply exact task registration. For 8010 and 8765, compare the current PID/executable/command/repo/port with the test-runtime baseline; stop only matched processes. Start API, wait for health, then start Web and wait for `/workbench` plus same-origin registry v2.

- [ ] **Step 3: Start the internal health task**

Confirm one-minute repetition, state file root, zero secret response logging and initial Healthy status. A single synthetic failed probe must only record; do not deliberately stop PostgreSQL.

- [ ] **Step 4: Test component recovery**

After ownership verification, stop the v0.3 Web child only. Confirm the task or health policy restores Web without restarting API, PostgreSQL, old API or the management tunnel. Repeat for v0.3 API only after Web recovery is stable. Record the five-minute cooldown behavior without waiting by using the module’s already-tested synthetic state; do not cause repeated production failures.

- [ ] **Step 5: Verify persistence definitions without reboot**

Export task XML and verify SYSTEM principal, AtStartup trigger, restart settings, direct wrapper path, fixed working roots and no plaintext secret. Operating-system reboot remains blocked pending separate approval.

---

### Task 14: Establish the restricted independent Web tunnel and verify the internal chain

**Files/state:**
- One restricted authorized-key line on the jump host.
- Task `Employ26-v0.3-WebTunnel` on the business server.
- Jump listener `127.0.0.1:28765` only.

**Interfaces:**
- Makes the v0.3 Web reachable only from the jump host loopback, without touching 22022.

- [ ] **Step 1: Install and validate the restricted public key**

Apply the key installer. Run `sshd -t`, verify the file ACL and key fingerprint, and confirm the existing management key/task and 22022 listener are unchanged.

- [ ] **Step 2: Register and start the WebTunnel task**

Verify the business-side task command exactly matches the approved SSH arguments and key. Start it and wait for jump `127.0.0.1:28765`.

- [ ] **Step 3: Verify listener ownership and proxy content**

On the jump host, require 28765 bound only to IPv4 loopback and owned by the new SSH session. Request `/workbench` and `/api/research/registry`; require 200 and v2.

- [ ] **Step 4: Prove isolation and recovery**

Confirm 28765 is not reachable through the jump host’s non-loopback NIC. Stop only the owned WebTunnel process once; verify the task restores 28765 while 22022, PostgreSQL, 8000, 8010 and 8765 PIDs remain unaffected.

---

### Task 15: Install Caddy, pass ACME staging, and stop if the public network gate is closed

**Files/state:**
- Verified Caddy v2.11.4 under `C:\ProgramData\Employ26\Caddy`.
- Staging Caddyfile containing only the BCrypt hash.
- Tasks `Employ26-v0.3-Caddy` and `Employ26-v0.3-PublicHealth`.

**Interfaces:**
- Opens 80／443 only through Caddy and obtains a staging IP certificate before production.

- [ ] **Step 1: Reconfirm public port ownership and Alibaba boundary**

80 and 443 must still be free locally. Record the current Alibaba security-group expectation; do not alter unrelated firewall profiles or rules. If security-group administration is unavailable, proceed only to the external reachability test and stop there if blocked.

- [ ] **Step 2: Install verified Caddy and activate staging config**

Run the fixed installer, verify version/SHA-512, copy only the hash to the jump secret path, render staging config with HSTS disabled, run `caddy validate`, register Caddy/PublicHealth tasks and start Caddy.

- [ ] **Step 3: Verify local authentication boundary before external use**

Against local HTTPS:

- no Authorization → 401;
- wrong Authorization → 401;
- correct credential → `/workbench` 200 and registry v2;
- error response contains no internal path, port or stack;
- HTTP redirects to HTTPS except Caddy-managed ACME handling;
- logs contain no Authorization, Cookie, password or hash.

- [ ] **Step 4: Verify external 80／443 reachability and staging ACME**

Use an independent external network, not the jump host itself. Confirm 80 and 443 reach `8.163.93.151` and staging issuance succeeds with IP subject and `shortlived` profile. If the security group blocks either required path, stop, leave the internal chain documented, and do not use high-port HTTP or self-signed TLS.

---

### Task 16: Activate the production IP certificate and validate the public security boundary

**Files/state:**
- Production Caddyfile and Let’s Encrypt IP certificate.
- HSTS remains disabled until browser success in this task.

**Interfaces:**
- Produces a browser-trusted authenticated public entry without exposing internal ports.

- [ ] **Step 1: Switch only ACME environment to production**

Render production with HSTS disabled, validate, atomically activate, and use Caddy graceful reload. Do not restart unrelated services.

- [ ] **Step 2: Validate certificate facts externally**

Require a trusted chain, subject/SAN for `8.163.93.151`, expected Let’s Encrypt issuer, no browser warning, `shortlived` validity window and certificate state above the 72-hour warning threshold immediately after issuance.

- [ ] **Step 3: Validate authentication and API non-bypass**

From an external client:

- `GET /`, `/workbench`, `/api/health`, `/api/research/registry` without credentials → 401;
- wrong credentials → 401;
- correct credentials → page 200, health 200 and registry v2;
- response headers include nosniff, DENY, no-referrer and noindex directives;
- server identity, internal paths and ports are absent from errors.

- [ ] **Step 4: Prove internal ports are not public**

Externally test 5432, 8000, 8010, 8765, 22022 and 28765; all must be closed, filtered or otherwise unreachable. 80 and 443 are the only new public listeners. Any internal-port exposure triggers immediate Caddy/WebTunnel rollback and security-group correction before continuing.

- [ ] **Step 5: Enable restrained HSTS after successful browser load**

Render production with `EnableHsts=$true`, validate and reload. Verify `Strict-Transport-Security` is present, has no `includeSubDomains`, and does not affect the unrelated Chinese domain.

---

### Task 17: Complete the browser and real-research acceptance matrix

**Files:**
- Modify only evidence: `docs/verification/2026-08-11_PUBLIC-IP-DEPLOYMENT.md`
- Save screenshots outside Git or in a deliberately documented, non-sensitive verification folder only after checking content.

**Interfaces:**
- Uses the public authenticated URL in an ordinary browser or the in-app browser if it is available.
- Produces human-visible evidence; HTTP-only checks are insufficient.

- [ ] **Step 1: Validate Landing and deployment truth**

Log in through Basic Auth. Confirm the banner exactly reads `公网受保护试运行 · 应用内身份认证尚未启用`, Landing’s only primary action enters the research workbench, maintenance is secondary, no sample/judgment leaks before action, and maintenance accurately separates Caddy auth from app auth.

- [ ] **Step 2: Run the three fixed real scenarios**

Execute time × region, occupation × skill structure, and platform × NLP quality. For each, verify loading preserves old results, result/table/evidence metadata agree, denominator and unmatched states remain visible, representative sample access follows the verified capability boundary, and no generated conclusion appears.

- [ ] **Step 3: Complete the six viewport matrix**

Test 360, 390, 768, 1024, 1280 and 1440 CSS pixels. Check no Chinese/English/number corruption, no clipping, 44×44 touch targets, 8px adjacent spacing, one primary action per region and correct mobile read-only scope.

- [ ] **Step 4: Complete accessibility and failure checks**

Use keyboard only for the core path, inspect focus rings and accessible names, verify chart text summaries and tables, city list alternative, color-independent state, native 200% zoom, `prefers-reduced-motion`, and no critical browser-console errors. Stop and fix via a new TDD cycle if a product defect appears; do not mark it as an operational exception.

---

### Task 18: Verify renewal, recovery and rollback; hold operating-system reboot for separate approval

**Files/state:**
- Health state/logs, last-known-good Caddy config, task XML, service recovery and rollback evidence.

**Interfaces:**
- Proves component-level persistence and reversible deployment.

- [ ] **Step 1: Verify Caddy certificate automation without forcing unsafe production issuance**

Inspect Caddy certificate automation state and logs, run a staging reissuance/renewal exercise in the staging data root, then return to the untouched production data root. Confirm the loaded production certificate remains healthy and the public task monitors the 72h/24h boundaries.

- [ ] **Step 2: Verify each component-level recovery once**

With exact ownership checks, stop Caddy, WebTunnel, Web and API one at a time. Confirm only that component recovers and all unrelated PID/listener invariants remain. Use the controlled service restart already completed for PostgreSQL; do not repeatedly interrupt it.

- [ ] **Step 3: Execute rollback drills with non-serving fixtures first**

Use alternate test roots/ports to prove last-known-good Caddy restoration, exact key-line removal, scheduled-task restoration and PostgreSQL prior-start-command reconstruction. Then run production `-PlanOnly` rollback and compare every target with the live inventory. Do not take down a healthy public entry merely to demonstrate full rollback unless a real rollback trigger occurs.

- [ ] **Step 4: Ask for separate operating-system reboot authorization**

Report that task/service persistence definitions and component recovery are verified. Ask the user specifically whether to perform a controlled reboot of the business server and jump host. Until explicit approval, record `整机重启恢复：未执行（等待单独授权）`; do not infer consent from the deployment approval.

- [ ] **Step 5: If and only if approved, reboot one host at a time**

Reboot the business server first, wait for PostgreSQL/API/Web/WebTunnel health and old API/management tunnel preservation, then reboot the jump host and wait for Caddy/TLS/auth. At every stage retain the other host as a diagnostic path. If approval is not given, completion language must explicitly preserve this limitation.

---

### Task 19: Final evidence, credential handoff, documentation and completion decision

**Files:**
- Modify: `docs/verification/2026-08-11_PUBLIC-IP-DEPLOYMENT.md`
- Create: `docs/operations/2026-08-11-public-ip-runbook.md`
- Modify: `docs/README.md`
- Modify: `docs/CHANGELOG.md`
- Modify: `docs/v0.3/00-项目治理/2026-08-08_方案决策索引_v0.3.md`
- Modify: `docs/v0.3/04-开发记录/2026-08-11_当前进度与后续任务交付说明_v0.3.md`
- Modify: `AGENTS.md`

**Interfaces:**
- Produces a redacted operations handoff and an evidence-backed status claim.

- [ ] **Step 1: Write the runbook from executed facts**

Include architecture, exact task/service names, fixed paths, start/stop/status commands, health chain, certificate thresholds, credential rotation, log roots/retention, safe rollback, known limitations and a reminder that app auth is not implemented. Do not include passwords, hashes, keys, database URLs or complete records.

- [ ] **Step 2: Close every completion criterion with current evidence**

The verification ledger must link each criterion to exact timestamped output or browser evidence. Anything not actually executed remains `未执行` or `受阻`; never change it to passed based on the plan itself.

- [ ] **Step 3: Hand off the login privately**

Tell the user where the local current-user-only credential file is located without echoing its contents. Ask the user to open it, log in successfully and save it in their password manager. Only after the user confirms preservation, request approval to delete that exact private file and hash-transfer artifact. Report whether deletion is recoverable.

- [ ] **Step 4: Decide the exact status wording**

Write `Employ26 v0.3 已成功部署` only when all design completion criteria are current and passed. If operating-system reboot was not approved but every other condition passed, use `Employ26 v0.3 公网受保护试运行入口已完成；整机重启恢复演练待授权` rather than silently treating reboot as passed.

- [ ] **Step 5: Run final verification and commit documentation**

```powershell
git diff --check
git status --short --branch
rg -n --hidden -g '!frontend/node_modules/**' -g '!frontend/.next/**' -g '!docs/superpowers/plans/2026-08-11-public-ip-deployment.md' -e 'BEGIN (RSA|OPENSSH|EC) PRIVATE KEY' -e 'Authorization:[[:space:]]+[^*]' -e 'postgres(ql)?://[^ ]+:[^ ]+@' -e '(password|secret|token)[[:space:]]*[:=][[:space:]]*[^$[:space:]]+' .
git add AGENTS.md docs
git diff --cached --check
git commit -m "docs(DEPLOY-001): 回填公网部署证据与运维交接"
git status --short --branch
```

Expected: secret scan has no sensitive match, diff check exits 0, final worktree is clean. Do not push or merge without a new explicit instruction.

## Stop conditions

Stop immediately, preserve evidence, and do not improvise if any of the following occurs:

- local or server Git state is dirty, divergent or not the approved branch;
- an existing listener/task/service has an unknown owner;
- the old 8000 API or 22022 management tunnel would need modification;
- PostgreSQL database or read-only flags differ;
- a deployment script proposes a path outside the dedicated roots;
- Caddy checksum/version differs;
- OpenSSH cannot enforce the restricted key and loopback-only reverse listener;
- Alibaba security group blocks ACME/public 80／443;
- staging or production IP certificate fails;
- unauthenticated page or API request reaches the upstream;
- an internal port is publicly reachable;
- logs contain secrets or research-sensitive content;
- a browser defect blocks the core path;
- recovery crosses component boundaries or enters a restart loop;
- rollback plan cannot reconstruct the exact prior state;
- completion would require an unapproved operating-system reboot, database write, push or merge.

## Commit sequence

The intended local commit sequence is:

```text
docs(DEPLOY-001): 建立公网部署验证账本
fix(DEPLOY-001): 对齐公网试运行状态文案
test(OPS-001): 建立部署配置安全契约
feat(OPS-001): 固化进程所有权与任务规格
feat(SEC-001): 安全渲染Caddy与公网凭据
feat(OPS-001): 实现分层健康与冷却恢复规则
feat(OPS-001): 建立业务服务器持久化脚本
feat(SEC-001): 建立跳板机HTTPS部署脚本
test(DEPLOY-001): 验证本地部署实现门槛
docs(DEPLOY-001): 回填公网部署证据与运维交接
```

Each commit must pass its focused tests and `git diff --check`; the full gate runs before server synchronization and again before final documentation.
