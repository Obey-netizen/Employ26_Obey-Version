# Employ26 v0.3 New VPS Dual-Domain Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish the current Employ26 v0.3 Windows-hosted read-only research workbench through `华南师范大学.monster` and `华南原神大学.monster` on the Ubuntu VPS `207.56.8.8`, using trusted HTTPS, outer Basic Auth, restricted key-only reverse SSH forwarding, and recoverable local/VPS services.

**Architecture:** Next.js, FastAPI, and PostgreSQL remain loopback-only on the Windows business host. A dedicated reverse SSH tunnel exposes only the Next.js listener to `127.0.0.1:28765` on the Ubuntu VPS; Caddy terminates HTTPS for both Punycode domains, enforces Basic Auth, and proxies to that loopback endpoint. Administrative SSH and tunnel SSH use separate Ed25519 keys; the supplied root password is used once from process memory to install the administrative public key and is never persisted.

**Tech Stack:** PowerShell 5.1, Windows Task Scheduler, OpenSSH/Ed25519, Python 3 with AsyncSSH for bootstrap only, Ubuntu 24.04 systemd, Caddy stable package, Next.js 16, FastAPI/Uvicorn, PostgreSQL 18.

## Global Constraints

- Authoritative design: `docs/superpowers/specs/2026-08-15-new-vps-dual-domain-deployment-design.md` (`DEPLOY-002`).
- Current branch: `feat/research-workbench-v1`; do not push, merge, force-push, or reset the branch.
- Preserve all pre-existing untracked files and review them before adopting them into a commit.
- Do not recreate `D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime`; use `C:\ProgramData\Employ26\Runtime`.
- Do not modify or stop the old API on `127.0.0.1:8000`, PostgreSQL except for read-only health checks, or the existing management tunnel to the old jump host.
- Keep PostgreSQL, FastAPI `8010`, Next.js `8765`, and VPS tunnel listener `28765` on loopback addresses.
- Public VPS ports are limited to SSH `23421`, HTTP `80`, and HTTPS `443`.
- Do not copy database credentials, the database, full recruitment records, judgments, exports, or research samples to the VPS.
- Use Punycode `xn--xkrsa875bzrciye600f.monster` and `xn--xkrsa0ti6rf4cf98d.monster` in machine configuration.
- Keep the approved temporary ActiveStore route `207.56.8.8/32` through interface `8` and gateway `222.200.135.129` while deployment access is required; do not alter the global Meta Tunnel.
- Do not disable root password authentication or reboot either host without separate user approval.
- Every implementation change follows red-green TDD and a focused Chinese Conventional Commit.
- Never print or persist the supplied SSH password; after administrative key verification, all connections use the pinned host key and dedicated private key.

---

## File Map

| File | Responsibility |
|---|---|
| `deploy/windows/config/deployment.example.json` | Secret-free deployment contract for the new VPS, domains, loopback ports, task names, and ProgramData paths |
| `deploy/windows/modules/Employ26.Deployment/Employ26.Deployment.psm1` | Validate configuration, paths, ports, domains, and secret-free invariants |
| `deploy/windows/modules/Employ26.Deployment/Employ26.Deployment.psd1` | Export module functions and record the revised module version |
| `deploy/windows/tests/Config.Tests.ps1` | Red-green tests for the revised configuration contract |
| `deploy/windows/tests/ScriptContract.Tests.ps1` | Static safety tests for runtime, task, tunnel, health, and Linux proxy scripts |
| `deploy/windows/internal/Start-V03Api.ps1` | Start the loopback-only FastAPI process with ProgramData logs and PID state |
| `deploy/windows/internal/Start-V03Web.ps1` | Start the loopback-only Next.js production process with ProgramData logs and PID state |
| `deploy/windows/internal/Start-WebTunnel.ps1` | Start the restricted reverse SSH tunnel to the new VPS using the tunnel key and pinned known_hosts |
| `deploy/windows/internal/Test-V03Health.ps1` | Check PostgreSQL/API/Web/tunnel health without crossing component ownership boundaries |
| `deploy/windows/Install-V03Tasks.ps1` | Validate ownership, back up existing task XML, and register the four v0.3 tasks; support `-PlanOnly` |
| `deploy/linux/Caddyfile.template` | Secret-free, dual-domain Caddy template with Basic Auth placeholder, headers, and loopback upstream |
| `deploy/linux/bootstrap-vps.sh` | Idempotently create the restricted tunnel user, install Caddy from its official stable repository, and validate non-secret prerequisites |
| `docs/verification/2026-08-15_NEW-VPS-DUAL-DOMAIN-DEPLOYMENT.md` | Timestamped evidence ledger for every local, tunnel, TLS, authentication, browser, recovery, and rollback gate |
| `docs/operations/2026-08-15-new-vps-dual-domain-runbook.md` | Redacted start/stop/status/health/rotation/recovery guide |

---

### Task 1: Revise the deployment configuration contract with TDD

**Files:**
- Modify: `deploy/windows/tests/Config.Tests.ps1`
- Modify: `deploy/windows/config/deployment.example.json`
- Modify: `deploy/windows/modules/Employ26.Deployment/Employ26.Deployment.psm1`
- Modify: `deploy/windows/modules/Employ26.Deployment/Employ26.Deployment.psd1`

**Interfaces:**
- Consumes: DEPLOY-002 fixed hosts, ports, domains, tasks, paths, and thresholds.
- Produces: `Import-Employ26Config -Path 'deploy\windows\config\deployment.example.json'` and `Assert-Employ26Config -Config $Config` returning a validated secret-free configuration.

- [ ] **Step 1: Add failing configuration assertions**

  Extend `Config.Tests.ps1` so the valid fixture must contain:

  ```powershell
  Assert-Equal $c.publicServer.address '207.56.8.8'
  Assert-Equal ([int]$c.publicServer.sshPort) 23421
  Assert-Equal $c.publicServer.tunnel.address '127.0.0.1'
  Assert-Equal ([int]$c.publicServer.tunnel.port) 28765
  Assert-Equal $c.domains[0] 'xn--xkrsa875bzrciye600f.monster'
  Assert-Equal $c.domains[1] 'xn--xkrsa0ti6rf4cf98d.monster'
  Assert-Equal $c.paths.runtimeRoot 'C:\ProgramData\Employ26\Runtime'
  Assert-Equal $c.paths.sshRoot 'C:\ProgramData\Employ26\SSH'
  ```

  Add mutations which reject `0.0.0.0` for any internal listener, SSH ports other than `23421`, a public tunnel address, any third domain, a runtime root under `D:\PythonProjects`, a key path outside `sshRoot`, and properties matching `password|secret|token|cookie|authorization`.

- [ ] **Step 2: Run the configuration test and verify red**

  Run:

  ```powershell
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\Config.Tests.ps1
  ```

  Expected: failure because `publicServer`, `domains`, and `sshRoot` do not exist and the old Windows Caddy metadata is still required.

- [ ] **Step 3: Replace the example fixture with the DEPLOY-002 contract**

  Use schema version `2`, preserve `deploymentMode: protected-public-ip`, preserve local database/API/Web ports, replace `jumpHost` with `publicServer`, add the two Punycode domains, set `runtimeRoot` to `C:\ProgramData\Employ26\Runtime`, and set `sshRoot` to `C:\ProgramData\Employ26\SSH`. Do not include passwords, hashes, private keys, database URLs, or credential file contents.

- [ ] **Step 4: Implement minimal schema-2 validation**

  Update `Assert-Employ26Config` to accept only:

  ```text
  schemaVersion, deploymentMode, database, businessServer,
  publicServer, domains, tasks, paths, thresholds
  ```

  Validate exact fixed values, absolute Windows paths, containment of `logs`, `pids`, `state`, and `rollback` under `runtimeRoot`, and containment of `adminKey`, `tunnelKey`, and `knownHosts` under `sshRoot`. Remove the old Windows Caddy release validation.

- [ ] **Step 5: Run the focused and aggregate tests**

  Run:

  ```powershell
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\Config.Tests.ps1
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\Invoke-All.ps1
  ```

  Expected: both exit `0` and print `ALL TESTS PASSED`.

- [ ] **Step 6: Commit the contract**

  ```powershell
  git add deploy/windows/config/deployment.example.json deploy/windows/modules/Employ26.Deployment deploy/windows/tests/Config.Tests.ps1
  git diff --cached --check
  git commit -m "feat(OPS-002): 建立新VPS双域名部署契约"
  ```

---

### Task 2: Make local launchers and health checks safe and testable

**Files:**
- Create: `deploy/windows/tests/ScriptContract.Tests.ps1`
- Modify: `deploy/windows/internal/Start-V03Api.ps1`
- Modify: `deploy/windows/internal/Start-V03Web.ps1`
- Modify: `deploy/windows/internal/Start-WebTunnel.ps1`
- Create: `deploy/windows/internal/Test-V03Health.ps1`

**Interfaces:**
- Consumes: validated schema-2 configuration and existing application entry points.
- Produces: one owned foreground process per launcher, PID files under `C:\ProgramData\Employ26\Runtime\pids`, logs under `...\logs`, and a JSON health result under `...\state\health.json`.

- [ ] **Step 1: Write failing static contract tests**

  Test that all three launchers default to the current repository and ProgramData runtime; API/Web bind only to `127.0.0.1`; Web compiles against `http://127.0.0.1:8010`; the tunnel uses `207.56.8.8`, port `23421`, user `employ26-tunnel`, remote bind `127.0.0.1:28765`, `BatchMode=yes`, `StrictHostKeyChecking=yes`, `ExitOnForwardFailure=yes`, a dedicated tunnel key, and the dedicated known_hosts file. Reject the old server `8.163.93.151`, `Administrator@`, the old runtime path, and any plaintext password property.

- [ ] **Step 2: Run the script contract test and verify red**

  Run:

  ```powershell
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\ScriptContract.Tests.ps1
  ```

  Expected: failure on old server/user/runtime defaults and the missing health script.

- [ ] **Step 3: Update the three launchers minimally**

  Each launcher must accept `RepoRoot`, `RuntimeRoot`, and its fixed port as parameters; validate exact ports and paths; create only `logs`, `pids`, and `state` beneath the validated runtime root; write PID only after the child remains alive for five seconds; and never stop an existing listener unless PID, executable, command line, working directory, and scheduled-task ownership all match.

- [ ] **Step 4: Implement the health script**

  `Test-V03Health.ps1` must emit one JSON object containing component states for PostgreSQL, API `/health`, API registry version, Web `/workbench`, same-origin registry version, local listeners, and tunnel reachability. It may record failures, but it must not restart a component in this task.

- [ ] **Step 5: Run focused and aggregate tests**

  Run the script contract test and `Invoke-All.ps1`; expected exit `0` with no secret-pattern matches.

- [ ] **Step 6: Commit the local runtime scripts**

  ```powershell
  git add deploy/windows/internal deploy/windows/tests/ScriptContract.Tests.ps1
  git diff --cached --check
  git commit -m "feat(OPS-002): 固化本机运行与健康检查脚本"
  ```

---

### Task 3: Add recoverable Windows task registration with TDD

**Files:**
- Modify: `deploy/windows/tests/ScriptContract.Tests.ps1`
- Create: `deploy/windows/Install-V03Tasks.ps1`

**Interfaces:**
- Consumes: the three launchers and health script from Task 2.
- Produces: `Install-V03Tasks.ps1 -ConfigPath 'deploy\windows\config\deployment.example.json' [-PlanOnly]`, task XML backups under the configured rollback directory, and four fixed scheduled tasks.

- [ ] **Step 1: Add failing task-registration tests**

  Assert that `-PlanOnly` is mandatory-safe and performs no registration; task names are exactly `Employ26-v0.3-API`, `Employ26-v0.3-Web`, `Employ26-v0.3-WebTunnel`, and `Employ26-v0.3-Health`; every existing task is exported before replacement; task actions point only into the current repository; and the script refuses to touch tasks with unexpected action ownership.

- [ ] **Step 2: Run the test and verify red**

  Expected: failure because `Install-V03Tasks.ps1` does not exist.

- [ ] **Step 3: Implement plan-only inventory and exact ownership guards**

  The plan output must show intended action, trigger, principal, current task state, current action, backup path, and whether the replacement is allowed. It must fail closed on unknown owners and never call `Unregister-ScheduledTask` without a verified backup.

- [ ] **Step 4: Implement idempotent registration**

  Register the four tasks under `SYSTEM`, at startup, with delayed API/Web/Tunnel ordering and a 60-second repeating health trigger. Configure task-level retries without restarting unrelated components. Do not register PostgreSQL or change its service in this deployment.

- [ ] **Step 5: Run tests and a local `-PlanOnly` execution**

  Save the redacted plan output in the verification ledger. Expected: tests pass and the plan identifies only the four v0.3 tasks.

- [ ] **Step 6: Commit the task installer**

  ```powershell
  git add deploy/windows/Install-V03Tasks.ps1 deploy/windows/tests/ScriptContract.Tests.ps1
  git diff --cached --check
  git commit -m "feat(OPS-002): 建立可回滚的本机任务注册"
  ```

---

### Task 4: Add restricted VPS and Caddy assets with TDD

**Files:**
- Modify: `deploy/windows/tests/ScriptContract.Tests.ps1`
- Create: `deploy/linux/Caddyfile.template`
- Create: `deploy/linux/bootstrap-vps.sh`

**Interfaces:**
- Consumes: two Punycode domains, loopback upstream `127.0.0.1:28765`, and a runtime-supplied Basic Auth hash.
- Produces: an idempotent VPS bootstrap and a Caddy configuration template containing the literal marker `__EMPLOY26_BASIC_AUTH_HASH__` for runtime replacement.

- [ ] **Step 1: Add failing Linux asset tests**

  Assert both domains appear exactly once in the site label; `basic_auth` precedes `reverse_proxy`; the upstream is only `127.0.0.1:28765`; required response headers are present; the template contains the hash marker but no plaintext password; and bootstrap creates `employ26-tunnel` without an interactive shell while preserving SSH `23421`.

- [ ] **Step 2: Run the test and verify red**

  Expected: failure because the Linux assets do not exist.

- [ ] **Step 3: Implement the Caddy template**

  Configure the two Punycode hosts, `basic_auth employ26 __EMPLOY26_BASIC_AUTH_HASH__`, `encode zstd gzip`, the four approved security headers, and `reverse_proxy 127.0.0.1:28765` with explicit dial and response-header timeouts. Do not enable HSTS yet.

- [ ] **Step 4: Implement the idempotent VPS bootstrap**

  Require root, verify Ubuntu 24.04, refuse if 80/443/28765 have unknown listeners, create `employ26-tunnel` with locked password and `/usr/sbin/nologin`, set `.ssh` permissions, install Caddy only from the official stable repository documented by Caddy, and leave Caddy stopped until its rendered configuration passes validation.

- [ ] **Step 5: Run tests and shell syntax checks**

  Run:

  ```powershell
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\Invoke-All.ps1
  ```

  Then run `bash -n deploy/linux/bootstrap-vps.sh` through WSL if available; if WSL is unavailable, run `bash -n` on the VPS before execution and record that boundary.

- [ ] **Step 6: Commit the VPS assets**

  ```powershell
  git add deploy/linux deploy/windows/tests/ScriptContract.Tests.ps1
  git diff --cached --check
  git commit -m "feat(SEC-002): 建立双域名代理与受限隧道资产"
  ```

---

### Task 5: Create and verify administrative and tunnel keys

**Files/state:**
- Create outside Git: `C:\ProgramData\Employ26\SSH\admin_ed25519`
- Create outside Git: `C:\ProgramData\Employ26\SSH\tunnel_ed25519`
- Create outside Git: `C:\ProgramData\Employ26\SSH\known_hosts`
- Modify remote: `/root/.ssh/authorized_keys`
- Modify remote: `/home/employ26-tunnel/.ssh/authorized_keys`
- Create evidence: `docs/verification/2026-08-15_NEW-VPS-DUAL-DOMAIN-DEPLOYMENT.md`

**Interfaces:**
- Consumes: one-time root password from process memory and pinned host fingerprint `SHA256:8YbGztOJtyG54ONkQATTc3cO3NBC4DyMpQP4aT97KyE`.
- Produces: strict key-authenticated administrative access and a separately restricted tunnel identity.

- [ ] **Step 1: Record pre-change SSH state**

  Record server host fingerprint, `sshd -T` relevant values, existing `/root/.ssh` modes, authorized key fingerprints, and listeners. Do not record key bodies or the password.

- [ ] **Step 2: Generate two Ed25519 keys without passphrases**

  Use `ssh-keygen -t ed25519 -a 100` with explicit paths and comments `employ26-admin-20260815` and `employ26-tunnel-20260815`. Restrict directory and private-key ACLs to `SYSTEM` and `Administrators`; verify public key files remain readable for installation.

- [ ] **Step 3: Bootstrap the administrative key once**

  Use AsyncSSH with `known_hosts=None` only after programmatically comparing the received host key fingerprint with the pinned DEPLOY-002 fingerprint. Read the root password from a transient environment variable, remove it from the process environment immediately, append the administrative public key idempotently, and enforce `/root/.ssh` `0700` plus `authorized_keys` `0600`.

- [ ] **Step 4: Verify key-only administration**

  Connect with the explicit admin key and pinned known_hosts, run `id -u`, `hostname`, and a harmless `true`; expected UID `0`, hostname `Syraga`, and exit `0`. Verify an intentionally wrong key is rejected. Do not disable password authentication.

- [ ] **Step 5: Install and verify the restricted tunnel key**

  Run the bootstrap script to create the account, install an authorized key line using `restrict,port-forwarding,permitlisten="127.0.0.1:28765"`, verify a normal shell command is rejected, verify the intended reverse forward succeeds, and verify a different remote listen port is rejected.

- [ ] **Step 6: Record evidence without secrets**

  Create the verification ledger with timestamp, key algorithms and fingerprints, ACL summaries, remote authorization restrictions, and pass/fail results. Never include key material or the root password.

---

### Task 6: Build and start the local read-only application stack

**Files/state:**
- Current source tree and ignored `.test-space` state.
- ProgramData runtime directories, logs, PID files, and task XML backups.
- Modify evidence ledger only.

**Interfaces:**
- Consumes: local launchers and task installer.
- Produces: healthy loopback listeners on API `8010` and Web `8765`, with same-origin registry version `research-registry-2026-08-11-v2`.

- [ ] **Step 1: Capture the pre-change ownership baseline**

  Record Git branch/HEAD/status, PostgreSQL listener/PID/service, old API `8000`, current v0.3 tasks, existing management tunnel, free space, time sync, and the approved host route. Stop if any unknown owner would be replaced.

- [ ] **Step 2: Run the full local quality gate**

  Run backend tests, Python compilation, deployment PowerShell tests, frontend deployment tests, TypeScript, ESLint, and the Next.js Webpack production build with the fixed API origin and deployment mode. Record exact counts and exits.

- [ ] **Step 3: Re-verify the database read-only boundary**

  Run only `SELECT current_database(), current_setting('default_transaction_read_only'), current_setting('transaction_read_only')`. Expected database `Employ26` and both flags `on`. Do not run DDL, DML, refresh, or migration commands.

- [ ] **Step 4: Run task registration in plan-only mode**

  Compare every proposed task action and backup path with the recorded baseline. Stop on unknown ownership.

- [ ] **Step 5: Register and start API and Web tasks**

  Replace only verified v0.3 tasks, start API then Web, and wait on health conditions rather than fixed sleeps. Confirm `127.0.0.1:8010`, `127.0.0.1:8765`, `/health`, `/workbench`, and same-origin registry v2.

- [ ] **Step 6: Verify preserved services**

  Confirm old API `8000`, PostgreSQL PID/listener/read-only flags, and the existing management tunnel remain unchanged.

- [ ] **Step 7: Commit any implementation corrections found by the gate**

  If code changes are required, use a new focused TDD commit. If no code correction is required, do not create an empty commit.

---

### Task 7: Establish the persistent restricted reverse tunnel

**Files/state:**
- `Employ26-v0.3-WebTunnel` scheduled task.
- VPS loopback listener `127.0.0.1:28765`.
- Local/VPS logs and evidence ledger.

**Interfaces:**
- Consumes: healthy local Web `127.0.0.1:8765` and restricted tunnel key.
- Produces: VPS-only loopback HTTP reachability to the current Next.js build.

- [ ] **Step 1: Start the tunnel manually with exact identity and host pinning**

  Use `BatchMode=yes`, explicit tunnel key, explicit known_hosts, `ExitOnForwardFailure=yes`, keepalive settings, and `-R 127.0.0.1:28765:127.0.0.1:8765`. Record only PID, endpoints, and exit status.

- [ ] **Step 2: Verify the loopback-only listener from the VPS**

  Confirm `ss -lntp` shows `127.0.0.1:28765`, `curl http://127.0.0.1:28765/workbench` returns `200`, and same-origin registry returns v2. Confirm no `0.0.0.0:28765` or `[::]:28765` listener exists.

- [ ] **Step 3: Verify external non-reachability**

  From the Windows host and an independent external source, TCP `207.56.8.8:28765` must fail. A public success is an immediate rollback trigger.

- [ ] **Step 4: Register and start the WebTunnel task**

  Stop the manual tunnel only after ownership is recorded, start the task, and repeat the loopback and external checks.

- [ ] **Step 5: Verify component-level recovery**

  Stop only the owned tunnel process once, confirm the task recovers it within the configured retry policy, and confirm API/Web/PostgreSQL PIDs remain unchanged.

---

### Task 8: Install Caddy and publish both authenticated HTTPS domains

**Files/state:**
- Remote `/etc/caddy/Caddyfile`
- Remote Caddy package, systemd service, certificates, and logs.
- Local current-user-only Basic Auth credential handoff file outside Git.
- Verification ledger.

**Interfaces:**
- Consumes: VPS loopback upstream and Caddy template.
- Produces: authenticated HTTPS for both domains with automatic certificate renewal.

- [ ] **Step 1: Recheck external port and DNS prerequisites**

  From the VPS, confirm both domains resolve to `207.56.8.8`. From the direct Windows route and an independent external source, confirm `80` and `443` are not intercepted by Meta Tunnel and can reach the VPS once Caddy listens.

- [ ] **Step 2: Run VPS bootstrap and record installed version**

  Execute the reviewed bootstrap using the admin key. Record Caddy package source/version and systemd unit state. Stop if an unknown process acquires 80, 443, or 28765.

- [ ] **Step 3: Generate the outer-auth credential safely**

  Generate at least 24 random characters with a cryptographic RNG, write the plaintext only to a current-user-readable temporary file outside Git, compute the Caddy hash without placing plaintext in command-line arguments, and retain only the hash on the VPS.

- [ ] **Step 4: Render and validate the Caddyfile**

  Replace exactly `__EMPLOY26_BASIC_AUTH_HASH__` with the generated hash, set root ownership and mode `0644`, run `caddy fmt --diff`, `caddy validate --config /etc/caddy/Caddyfile`, and save the prior configuration before replacement.

- [ ] **Step 5: Start Caddy and wait for production certificates**

  Enable and start the official `caddy` systemd service. Wait conditionally for certificates for both Punycode domains. Record subject alternative names, issuer, not-before/not-after, and service logs with secrets redacted.

- [ ] **Step 6: Verify unauthenticated and authenticated behavior**

  For each domain, verify HTTP redirects to HTTPS; unauthenticated `/`, `/workbench`, and `/api/research/registry` return `401`; authenticated endpoints return expected `200`/v2 content; and the four security headers are present. Verify Caddy logs do not contain `Authorization` or Cookie values.

- [ ] **Step 7: Enable restrained HSTS after browser success**

  Only after an ordinary browser successfully loads both domains, add `Strict-Transport-Security: max-age=86400` without `includeSubDomains`, validate, reload, and recheck both sites.

---

### Task 9: Complete browser, recovery, security, and rollback verification

**Files:**
- Modify: `docs/verification/2026-08-15_NEW-VPS-DUAL-DOMAIN-DEPLOYMENT.md`

**Interfaces:**
- Consumes: the live authenticated dual-domain deployment.
- Produces: evidence sufficient for the exact completion wording.

- [ ] **Step 1: Verify both domains show the same correct project**

  Check Landing, environment banner, workbench, maintenance boundary, same-origin API, and absence of historical project content on both domain names.

- [ ] **Step 2: Run the three fixed research scenarios**

  Run time × region, occupation × skill, and platform × NLP quality. Check result/table/evidence consistency, denominator, unmatched states, representative samples, stale-result preservation, and absence of generated conclusions.

- [ ] **Step 3: Run the responsive and accessibility matrix**

  Test 360, 390, 768, 1024, 1280, and 1440 CSS pixels, keyboard-only core flow, focus rings, accessible names, chart text/table alternatives, native 200% zoom, reduced motion, and browser console.

- [ ] **Step 4: Verify component recovery**

  Stop and recover Caddy, WebTunnel, Web, and API one at a time with ownership checks. Verify unrelated component PIDs and PostgreSQL remain unchanged. Do not reboot either host.

- [ ] **Step 5: Verify rollback plans without taking down the healthy entry**

  Run task installer `-PlanOnly`, validate the saved Caddy previous config, verify exact authorized-key fingerprints/removal commands, and confirm the ActiveStore host route removal command targets only `207.56.8.8/32`.

- [ ] **Step 6: Run external exposure and secret scans**

  Confirm only 80, 443, and 23421 are publicly reachable; scan Git, logs, task arguments, process command lines, and VPS configs for passwords, private keys, Authorization/Cookie values, database URLs, and complete records.

---

### Task 10: Final operations handoff and documentation

**Files:**
- Create: `docs/operations/2026-08-15-new-vps-dual-domain-runbook.md`
- Modify: `docs/verification/2026-08-15_NEW-VPS-DUAL-DOMAIN-DEPLOYMENT.md`
- Modify: `docs/README.md`
- Modify: `docs/CHANGELOG.md`
- Modify: `docs/v0.3/00-项目治理/2026-08-08_方案决策索引_v0.3.md`
- Modify: `docs/v0.3/04-开发记录/2026-08-11_当前进度与后续任务交付说明_v0.3.md`
- Modify: `AGENTS.md`

**Interfaces:**
- Consumes: actual deployment facts and evidence only.
- Produces: redacted operations handoff, credential-delivery record, and exact completion status.

- [ ] **Step 1: Write the runbook from executed facts**

  Include architecture, paths, task/service names, start/stop/status commands, health chain, certificate renewal, Basic Auth rotation, key rotation, logs, component recovery, rollback, Meta Tunnel route handling, and the reminder that application authentication is not implemented.

- [ ] **Step 2: Reconcile every DEPLOY-002 completion criterion**

  Link each criterion to timestamped command or browser evidence. Leave anything unexecuted as `未执行` or `待授权`.

- [ ] **Step 3: Hand off the outer-auth credential privately**

  Tell the user the exact current-user-only local file path without echoing its contents. Ask the user to save it in a password manager and successfully authenticate. Delete it only after explicit confirmation.

- [ ] **Step 4: Use exact completion wording**

  If every non-reboot criterion passes, state: `Employ26 v0.3 双域名公网受保护试运行入口已完成；整机重启恢复演练待授权。` Do not claim formal application authentication or a completed reboot test.

- [ ] **Step 5: Run final verification and commit documentation**

  ```powershell
  git diff --check
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy\windows\tests\Invoke-All.ps1
  git status --short --branch
  git add AGENTS.md docs
  git diff --cached --check
  git commit -m "docs(DEPLOY-002): 回填双域名部署证据与运维交接"
  git status --short --branch
  ```

  Do not push or merge.

## Stop Conditions

Stop immediately and preserve evidence if any of these occur:

- The current Git branch/HEAD changes unexpectedly or an existing unknown process/task would be replaced.
- The VPS host key differs from the pinned fingerprint.
- A password, private key, database URL, Authorization header, Cookie, complete record, sample, judgment, or export content reaches Git/logs/process arguments.
- The restricted tunnel identity obtains a normal shell or listens outside `127.0.0.1:28765`.
- PostgreSQL, API, Web, old API, or tunnel ports bind to a public interface.
- The database read-only flags are not both `on`.
- Caddy cannot validate, obtain trusted certificates, enforce authentication, or preserve log privacy.
- Either domain resolves away from `207.56.8.8` on a normal public resolver.
- An internal port is externally reachable or an unauthenticated request reaches Next.js/FastAPI.
- Recovery restarts an unrelated component, loops, or needs a host reboot.
- Completion would require a database write, unknown service change, root password disablement, Git push/merge, or host reboot not separately approved.

## Intended Commit Sequence

```text
docs(DEPLOY-002): 制定新VPS双域名部署差异规范
docs(DEPLOY-002): 编写新VPS双域名实施计划
feat(OPS-002): 建立新VPS双域名部署契约
feat(OPS-002): 固化本机运行与健康检查脚本
feat(OPS-002): 建立可回滚的本机任务注册
feat(SEC-002): 建立双域名代理与受限隧道资产
test(DEPLOY-002): 回填双域名部署验证证据
docs(DEPLOY-002): 回填双域名部署证据与运维交接
```
