# Employ26 v0.3 服务器隔离测试环境运行验证

| 字段 | 实测内容 |
|---|---|
| 文档编号 | VERIFY-TEST-001 |
| 日期 | 2026-08-11 |
| 本地分支与运行代码 HEAD | `feat/research-workbench-v1` / `7575a9135a093413674db31c7a16fed62ea00674` |
| 服务器分支与运行代码 HEAD | `feat/research-workbench-v1` / `7575a9135a093413674db31c7a16fed62ea00674` |
| 服务器目录 | `D:\PythonProjects\EmployDashboard-research-workbench-v0.3` |
| 数据库 | `Employ26`，默认事务与当前事务均只读 |
| PostgreSQL | `127.0.0.1:5432` / `[::1]:5432`，主 PID `20064` |
| 旧 API | `127.0.0.1:8000`，PID `34020`，从原正式目录恢复 |
| 新后端 | `127.0.0.1:8010`，PID `5448`，隔离仓库绝对 `run.py` |
| 新前端 | `127.0.0.1:8765`，PID `34548`，Next.js 生产构建 |
| 本地入口 | `http://127.0.0.1:18765/workbench` |
| 总体状态 | 自动化、数据库、API、代理和三项真实查询通过；普通浏览器视觉与交互验收待人工确认 |

## 1. 范围和非目标

本次目标是在服务器回环地址上运行 Employ26 v0.3 隔离测试环境，验证同步、构建、只读数据库、真实 API、前端代理和三个代表性科研查询。测试实例不替换旧 8000 API，不开放公网，不建立正式域名、TLS、账号、开机自启或生产级进程守护。

本次没有连接或修改上游 `eps`，没有执行 DDL、DML、迁移、物化视图刷新、数据修复或任意 SQL。所有业务查询均通过注册表白名单和项目 `fetch_rows()` 只读访问层执行。

## 2. Git 同步证据

服务器预检基线为 `e6985314ee7763d62e5af4d7652a57dfc1b17767`。本地以完整 Git bundle 同步至 `daf9b629180ebe9b254ae838b1ef85e1df213741`，服务器先通过祖先判断，再执行 `merge --ff-only`。

同步过程中发现服务器隔离目录仍是 `D:\PythonProjects\EmployDashboard-redesign` 的 Git worktree。`git count-objects -v` 报告一个 0 字节垃圾项：worktree 管理目录下的空 `refs` 目录。核对目录为空、路径完全匹配且公共 `refs` 不在该位置后移除；随后：

```text
in-pack: 652
packs: 2
garbage: 0
```

`git multi-pack-index verify` 完成 OID 顺序、对象排序和偏移验证。服务器 HEAD 可读取、父提交可读取、分支与工作区干净。

运行时又以 TDD 修复数据库 YAML 缩进解析，提交：

```text
7575a91 fix(DATA-001): 修复数据库配置缩进解析
```

服务器再次通过完整 bundle、祖先判断和 `merge --ff-only` 快进到 `7575a91`，没有覆盖、重置或改写历史。

## 3. 自动化测试与构建

同步区间 `e6985314..daf9b62` 对 `backend`、`frontend/package.json`、`frontend/package-lock.json` 的业务代码和依赖清单检查无输出，因此没有临时安装或升级依赖。

| 检查 | 命令摘要 | 实测结果 |
|---|---|---|
| 后端回归（修复前） | `python -m unittest discover -s tests -v` | 14／14，通过 |
| YAML 解析 RED | 单独运行新回归测试 | 真实解析器返回 `{}`，按预期失败 |
| YAML 解析 GREEN | 单独运行新回归测试 | 通过 |
| 后端回归（修复后，本地） | `python -m unittest discover -s tests -v` | 15／15，通过 |
| 后端回归（修复后，服务器） | `D:\Conda\python.exe -m unittest discover -s tests -v` | 15／15，通过，退出码 0 |
| Python 编译 | `python -m compileall -q backend` | 退出码 0 |
| TypeScript | `node node_modules\typescript\bin\tsc --noEmit` | 退出码 0 |
| ESLint | `npm.cmd run lint` | 退出码 0 |
| 前端生产构建 | `npm.cmd run build -- --webpack` | Next.js 16.2.9，编译成功，21 个路由生成完成 |
| 构建 ID | `frontend/.next/BUILD_ID` | `frhApG7ERiykzN2l-p0g4` |
| Git 清洁性 | `git status --short --branch`、`git diff --check` | 分支干净，退出码 0 |

前端构建前在服务器 CMD 中设置：

```cmd
set DASHBOARD_API_ORIGIN=http://127.0.0.1:8010
```

`frontend/.next/routes-manifest.json` 实测包含：

```text
"destination": "http://127.0.0.1:8010/api/:path*"
```

因此前端 `/api/*` 固化代理到新 8010 后端，而不是旧 8000。

## 4. 数据库只读边界

正式服务器 `backend/database.yaml` 存在，结构为顶层 `database:` 与缩进字段。原解析器在 `.strip()` 后判断缩进，导致配置字段被全部忽略；新增测试先真实复现 `{}`，再以最小修复保留原始行缩进事实。

PostgreSQL 18 数据目录为 `D:\PGData`。运行期间 PostgreSQL 曾因 Windows 控制台中断 `0xC000013A` 停止；`pg_ctl status` 确认无服务器进程，`pg_controldata` 显示集群仍标记运行中、数据页校验和开启、旧 PID 不存在。使用官方 `pg_ctl start -D D:\PGData -w -t 60` 恢复，未手工删除 `postmaster.pid`、未改配置、未直接修改数据文件。恢复后 `pg_isready` 返回“接受连接”。

通过项目批准的 `fetch_rows()` 执行固定 `SELECT`，实测：

```text
current_database()                    = Employ26
default_transaction_read_only         = on
transaction_read_only                 = on
```

连接探针设置 5 秒连接超时，只用于避免不可达数据库无限等待；未打印 user、password、连接 URL 或完整配置。

## 5. 进程、端口和日志

| 对象 | PID | 监听 | 可执行程序与命令行归属 |
|---|---:|---|---|
| PostgreSQL 主进程 | `20064` | `127.0.0.1:5432`、`[::1]:5432` | `D:\PostgreSQL\18\pgsql\bin\postgres.exe` / `D:\PGData` |
| 旧 API | `34020` | `127.0.0.1:8000` | `D:\Conda\python.exe D:\PythonProjects\EmployDashboard\backend\run.py` |
| 新 API | `5448` | `127.0.0.1:8010` | `D:\Conda\python.exe D:\PythonProjects\EmployDashboard-research-workbench-v0.3\backend\run.py` |
| 新前端 | `34548` | `127.0.0.1:8765` | `C:\Program Files\nodejs\node.exe ...\next start -H 127.0.0.1 -p 8765` |

新 API、前端和恢复后的旧 API 日志位于：

```text
D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime\api-20260811-202108.out.log
D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime\api-20260811-202108.err.log
D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime\web-20260811-202108.out.log
D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime\web-20260811-202108.err.log
D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime\legacy-api-20260811-204239.out.log
D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime\legacy-api-20260811-204239.err.log
```

PostgreSQL 当前日志仍由集群配置写入 `D:\PGData\log\startup.log`。本次未提交任何日志、PID、运行目录或数据库配置。

## 6. 健康检查、代理和注册表

| 检查 | 实测结果 |
|---|---|
| 新 API `/api/health` | `{"status":"ok"}` |
| 新 API `/openapi.json` | 包含 `/api/research/registry` |
| 新 API 注册表 | `research-registry-2026-08-11-v2` |
| 旧 API `/api/health` | `{"status":"ok"}` |
| 前端 `/workbench` | HTTP 200 |
| 前端 `/api/research/registry` | `research-registry-2026-08-11-v2` |
| 本地隧道 `/workbench` | HTTP 200，响应体 20,274 字节 |
| 本地隧道注册表 | `research-registry-2026-08-11-v2` |

本地隧道命令使用 `ExitOnForwardFailure=yes`，将 `127.0.0.1:18765` 转发到服务器 `127.0.0.1:8765`。测试入口依赖该 SSH 会话和服务器进程，不是公网地址。

## 7. 三个代表性真实查询

三个请求均来自 v2 注册表的现有组合，并通过 `POST /api/research/query` 执行。缓存命中后的本次耗时仅描述当前服务器环境，不是生产承诺。

| 注册组合 | 耗时 | 点数 | 来源视图 | 分母 | 返回值 | 限制条数 |
|---|---:|---:|---|---:|---:|---:|
| `records-by-month` | 18ms | 42 | `public.mv_dash_trends` | 10,520,753 | 10,520,753 | 3 |
| `hard-skill-category-by-occupation` | 29ms | 61 | `public.mv_dash_hard_by_major` | 10,520,753 | 11,959,555 条次 | 4 |
| `records-by-platform` | 19ms | 3 | `public.mv_dash_platform_dist` | 10,520,753 | 10,520,753 | 3 |

每项均满足：

- 结果点非空；
- 查询编号和证据编号存在；
- 来源视图、数据版本占位状态、分母、完整性和限制说明存在；
- 请求的 `verified,high-confidence` 质量层被记录到证据上下文；
- 当前来源没有 NLP 质量层列，因此 `quality_filter_applied=false`，没有虚报已筛选；
- 响应模型不含自动结论、建议或预测字段。

数据版本仍为 `materialized-view-refresh-version-unavailable`。结果指纹不能替代正式数据刷新版本。

## 8. 普通浏览器人工验收

当前状态：**待人工确认，不计为通过**。

Codex 的浏览器控制运行时返回空浏览器列表，无法自动执行可视、控制台、键盘或多视口检查。已遵循浏览器技能的诊断流程，没有改用外部 Playwright、Computer Use 或其他控制面冒充通过。

普通浏览器入口：

```text
http://127.0.0.1:18765/workbench
```

仍需人工记录：

- 三个异质研究任务的点击、图表、表格、证据与质量信息；
- 样本查看、返回研究、快照与错误恢复；
- 浏览器控制台是否有应用错误；
- 360、390、768、1024、1280、1440px；
- 键盘路径、焦点环、可访问名称；
- `prefers-reduced-motion`；
- 浏览器原生 200% 缩放。

## 9. 已知限制与恢复方式

- 当前是回环地址隔离测试环境，不是正式部署、不是公网入口，也没有启动服务或进程守护；服务器重启后不能保证自动恢复。
- SSH 跳板链路存在约数分钟的会话重置现象；隧道断开后本地 18765 会失效，需要重新建立隧道。
- PostgreSQL 由便携安装与 `D:\PGData` 运行，没有注册 Windows 服务。本次已恢复，但正式部署前需要设计受控启动、停止、日志与恢复机制。
- 新 API/前端的 PID 文件在运行目录中。停止前必须重新读取 PID、命令行和监听归属；只能停止命令行精确包含隔离仓库路径的进程。
- 旧 8000 本轮因同一次控制台中断停止后，从 `D:\PythonProjects\EmployDashboard` 原目录恢复为 PID 34020。不得把“PID 与预检时完全不变”写成通过。
- 不能通过发送 Ctrl+C 终止可能共享控制台的诊断会话；这可能传播到 PostgreSQL 或旧 API。后续应使用精确 PID 与命令行校验后停止单个测试进程。
- 正式数据刷新版本、完整自然月、完整 21 城来源和 NLP 质量层可筛选字段仍未建立。

安全核查命令摘要：

```powershell
Get-CimInstance Win32_Process -Filter "ProcessId=<PID>" |
  Select-Object ProcessId,Name,ExecutablePath,CommandLine
Get-NetTCPConnection -State Listen -LocalPort <PORT>
```

只有二者均与记录的仓库、进程和端口匹配时，才可停止新测试 API 或前端。PostgreSQL 应使用 `pg_ctl status/start/stop -D D:\PGData`，不得手工删除锁文件或直接结束未知子进程。

## 10. 退出判断

服务器同步、测试、构建、数据库只读、API 健康、前端代理、三端口共存、三个真实查询和 SSH 隧道自动化门槛已经通过。普通浏览器视觉与交互验收仍缺证据，因此：

- 阶段 5 不能写成“全部通过”；
- 当前不能写成正式部署、正式上线或公网可用；
- 当前测试环境可以交给用户在普通浏览器继续验收；
- 完成人工验收并回填记录后，才能决定是否进入正式进程守护、认证权限和部署方案。
