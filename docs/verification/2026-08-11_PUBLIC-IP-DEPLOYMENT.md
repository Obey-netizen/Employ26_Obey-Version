# Employ26 v0.3 公网原始 IP 持久化部署验证账本

| 字段 | 内容 |
|---|---|
| 文档编号 | DEPLOY-001 |
| 日期 | 2026-08-11 |
| 状态 | 部署进行中；本账本仅记录已执行证据 |
| 正式代码分支 | `feat/research-workbench-v1` |
| SOURCE_HEAD | `301b0a1d53db92fb3834622959957265ef9ec49f` |

## 基线

状态：已执行（仅本地源代码基线）。

- 分支：`feat/research-workbench-v1`。
- `SOURCE_HEAD`：`301b0a1d53db92fb3834622959957265ef9ec49f`。
- 工作区在创建本账本前无未提交修改。
- `git diff --check` 退出码为 0。
- `git fsck --no-progress` 退出码为 0；输出包含一个 dangling blob：`18874b010e7fd5b9955f58ca2f518f6140f6314f`。

## 本地测试

状态：未执行。

本任务仅复核冻结基线；不重复执行后端、Python 编译、TypeScript、ESLint 或 Next.js 构建。

## 服务器同步

状态：未执行（NEEDS_CONTEXT）。

未建立可安全使用的只读业务服务器认证会话，因此未采集业务服务器 hostname、时间、磁盘、监听端口、计划任务或服务事实。

## PostgreSQL

状态：未执行。

## API

状态：未执行。

## Web

状态：未执行。

## 隧道

状态：未执行。

## Caddy staging

状态：未执行。

## Caddy production

状态：未执行。

## 认证

状态：未执行。

## 外部端口扫描

状态：未执行。

## 浏览器矩阵

状态：未执行。

## 恢复

状态：未执行。

## 回滚

状态：未执行。

## 凭据交付

状态：未执行。

本账本不保存密码、私钥、令牌、完整数据库连接信息或 Authorization 值。

## 已执行命令

### 本地源代码基线

```powershell
git status --short --branch
git branch --show-current
git rev-parse HEAD
git diff --check
git fsck --no-progress
```

结果：分支与 `SOURCE_HEAD` 如“基线”所列；工作区干净；`git diff --check` 和 `git fsck --no-progress` 均退出码 0。

### 跳板机只读认证探测

```text
使用 SSH BatchMode=yes 与 20 秒连接超时发起只读认证探测。
```

结果：`Permission denied (publickey,password,keyboard-interactive).` 未向命令、日志或本账本输入任何密码、私钥、令牌或其他敏感值；因此没有执行任何远程检查，也没有修改任一服务器。

## 剩余阻塞项

- NEEDS_CONTEXT：需要可安全使用的跳板机只读认证会话，才能复核跳板机与业务服务器的当前事实，并确认 80、443、8765、22022 和 8000 的监听所有权符合 DEPLOY-001。
- 其余部署、验证、恢复、回滚和凭据交付步骤均未执行，不能据此作出完成判断。
-
## Task 1 baseline refill (2026-08-12)

Status: DONE for Task 1 read-only baseline confirmation. This section supersedes the earlier NEEDS_CONTEXT note. No server mutation was performed.

Jump host: hostname `iZvx7wsl24vxr8Z`; Microsoft Windows Server 2019 Datacenter 64-bit `10.0.17763.8755`; C: used `23,864,836,096` bytes, free `18,977,878,016` bytes; only `127.0.0.1:22022` listened among 80/443/22022/28765, owned by PID `4160` (`C:\Windows\System32\OpenSSH\sshd.exe`); no `Employ26-*` tasks/services listed.

Business host: hostname `WIN-CDI9LOJ3C9O`; Microsoft Windows Server 2025 Datacenter 64-bit `10.0.26100`; D: used `1,924,816,687,104` bytes, free `172,335,308,800` bytes; `127.0.0.1:5432` and `[::1]:5432` listened, owned by PID `14372` (`D:\PostgreSQL\18\pgsql\bin\postgres.exe`); 8000/8010/8765 were not listening; `Employ26-Backend`, `Employ26-CacheWarm`, `Employ26-Frontend` were `Ready` and untouched; no `Employ26-*` services returned.

Formal repo: `D:\PythonProjects\EmployDashboard-research-workbench-v0.3`, clean on `feat/research-workbench-v1` at `7b9917a882bb5330b6b33f8da8958891cf6a7236`.

No password, private key, token, full database URL, Authorization value, or sensitive command line is recorded.
## Current continuation audit (2026-08-12)

Status: BLOCKED before remote mutation. The requested database boundary remains the `Employ26` analytics copy only; no connection to the upstream `eps` database, no schema change, migration, refresh, or data write was attempted.

### Local verification executed

- Backend: `python -m unittest discover -s tests -v` from `backend` — 15 tests passed.
- Backend: `python -m compileall -q .` from `backend` — exit code 0.
- Frontend deployment-copy tests — 2 tests passed.
- Frontend TypeScript check — exit code 0.
- Frontend ESLint — exit code 0.
- Frontend production build with `DASHBOARD_API_ORIGIN=http://127.0.0.1:8010` and `NEXT_PUBLIC_EMPLOY26_DEPLOYMENT_MODE=protected-public-ip` — Next.js build completed and generated all listed routes.

The initial backend test invocation from the repository root failed during test collection because the tests intentionally import modules relative to `backend`; the same test suite passed from the documented `backend` working directory. No source fix was made for this execution-path issue.

### Remote read-only probe attempted

On 2026-08-12, the documented ProxyJump path to the existing management endpoint was attempted for a non-mutating hostname/listener/task/service check. The jump-host authentication returned `Permission denied`, followed by `Connection closed by UNKNOWN port 65535`. The database password supplied in chat was not used as an SSH password, was not embedded in a command, and was not written to disk.

Because the authenticated management session is unavailable, the following required gates remain unexecuted: current remote repository state, `Employ26` database name and both read-only session flags, API/Web startup, task/service registration, restricted Web tunnel, Caddy staging/production certificate issuance, external port isolation, browser acceptance, recovery, rollback, and credential handoff. No remote server, database, task, service, firewall rule, or public listener was modified.

### Current completion decision

`Employ26 v0.3` is not deployed. The local source is validated and the deployment design preserves the database-copy-only/read-only boundary, but the public entry cannot be truthfully reported until a valid, authorized SSH management session and the remaining deployment evidence are available.

### External reachability probe (2026-08-12 continuation)

Status: not reachable, consistent with the deployment not having been activated. TCP probes to `8.163.93.151:80` and `8.163.93.151:443` both returned `TcpTestSucceeded=False`; an HTTP HEAD request could not connect. No firewall, security-group, Caddy, or server-side setting was changed by this probe.

## Successful read-only transcript (2026-08-12)

Jump command block:
```powershell
hostname
Get-Date -Format o
Get-PSDrive C | Select-Object Name,Used,Free
Get-NetTCPConnection -State Listen | Where-Object LocalPort -in 80,443,22022,28765 | Sort-Object LocalPort
Get-ScheduledTask | Where-Object TaskName -like 'Employ26*' | Select-Object TaskName,State
Get-Service | Where-Object Name -like 'Employ26*' | Select-Object Name,Status,StartType
```
Output: `JUMP_TIME=2026-08-12T14:04:42.3501976+08:00`; hostname `iZvx7wsl24vxr8Z`; OS Microsoft Windows Server 2019 Datacenter 64-bit `10.0.17763.8755`; C used `23864836096`, free `18977878016`; only `127.0.0.1:22022` PID `4160` (`C:\Windows\System32\OpenSSH\sshd.exe`) listened; 80/443/28765 none; no Employ26 tasks/services.

Business command block:
```powershell
hostname
Get-Date -Format o
Get-PSDrive D | Select-Object Name,Used,Free
Get-NetTCPConnection -State Listen | Where-Object LocalPort -in 5432,8000,8010,8765 | Sort-Object LocalPort
Get-ScheduledTask | Where-Object TaskName -like 'Employ26*' | Select-Object TaskName,State
Get-Service | Where-Object Name -like 'Employ26*' | Select-Object Name,Status,StartType
git -C D:\PythonProjects\EmployDashboard-research-workbench-v0.3 status --short --branch
git -C D:\PythonProjects\EmployDashboard-research-workbench-v0.3 branch --show-current
git -C D:\PythonProjects\EmployDashboard-research-workbench-v0.3 rev-parse HEAD
```
Output: `JUMP_OR_BUSINESS_TIME=2026-08-12T14:03:54.8016905+08:00`; hostname `WIN-CDI9LOJ3C9O`; OS Microsoft Windows Server 2025 Datacenter 64-bit `10.0.26100`; D used `1924816687104`, free `172335308800`; `127.0.0.1:5432` and `[::1]:5432` PID `14372` (`D:\PostgreSQL\18\pgsql\bin\postgres.exe`) listened; 8000/8010/8765 none; Employ26-Backend/CacheWarm/Frontend Ready; no Employ26 services; repo clean on `feat/research-workbench-v1`, HEAD `7b9917a882bb5330b6b33f8da8958891cf6a7236`.

Passwords, private keys, tokens, full database URLs, Authorization values, and sensitive command lines are excluded. The earlier failed SSH probe remains historical context; all later deployment sections remain `未执行`.
