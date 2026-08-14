# Employ26 v0.3 阶段交付文档

| 项目 | 内容 |
|---|---|
| 文档编号 | STAGE-DELIVERY-20260812 |
| 交付日期 | 2026-08-12 |
| 目标版本 | Employ26 v0.3 research workbench |
| 当前分支 | `feat/research-workbench-v1` |
| 当前结论 | 部署准备与本地验证已完成一部分；公网入口尚未上线 |
| 数据边界 | 只允许连接 PostgreSQL `Employ26` 分析副本，并强制只读事务 |
| 公网目标 | `https://8.163.93.151/`（待完成） |

## 1. 阶段结论

本阶段完成了 v0.3 本地源代码、前端生产构建、后端测试和部署脚本的准备，并通过 SSH 只读核查确认了两台服务器的当前基础事实。业务服务器上的 v0.3 代码目录和 `Employ26` 副本配置已核对，但 v0.3 API `127.0.0.1:8010`、Web `127.0.0.1:8765` 在最近一次远端核查时均未监听；跳板机也没有 Caddy 或公网 80/443/28765 监听。因此，本阶段不能交付“已上线”或“公网可用”的结论。

当前可以交付的是：

- v0.3 源代码和隔离部署目录已存在；
- 本地后端、前端和部署脚本检查已通过；
- 数据库代码安全边界固定为 `Employ26`，不允许连接上游 `eps` 或其他数据库；
- 已确认现有正式旧服务和管理隧道的端口边界，下一阶段可在不替换旧服务的前提下继续；
- 已形成可执行的“业务机回环服务 → 独立反向 SSH Web 隧道 → 跳板机 Caddy → 公网 80/443”实施路径。

## 2. 已完成事项与证据

### 2.1 本地代码与测试

以下结果来自本轮或此前已记录的实际命令输出，未将计划中的命令写成已执行：

| 检查项 | 结果 | 证据 |
|---|---|---|
| 后端单元测试 | 15 项通过 | `backend` 工作目录执行 `python -m unittest discover -s tests -v` |
| Python 编译 | 通过 | `python -m compileall -q .` |
| 前端部署复制测试 | 2 项通过 | `frontend` 的 `npm run test:deployment` |
| TypeScript | 通过 | `npx tsc --noEmit` |
| ESLint | 通过 | `npm run lint` |
| Next.js 生产构建 | 通过 | 使用 `DASHBOARD_API_ORIGIN=http://127.0.0.1:8010` 与受保护公网模式构建 |
| PowerShell 部署脚本解析 | 通过 | Caddy、API、Web、WebTunnel 和检查器均 `PARSE_OK` |
| 部署脚本静态检查 | 通过 | `verify_deploy_scripts.ps1` 输出 `VERIFY_OK` |
| 危险模式扫描 | 未发现目标模式 | 未发现私钥、数据库 URL、`GatewayPorts=yes` 或内部端口 0.0.0.0 绑定 |
| Git 差异空白检查 | 通过 | `git diff --check` 返回码 0 |

本阶段新增或修正的部署文件：

- [`Start-V03Api.ps1`](../../deploy/windows/internal/Start-V03Api.ps1)：API 仅监听回环 `8010`，环境变量目标数据库为 `Employ26`；
- [`Start-V03Web.ps1`](../../deploy/windows/internal/Start-V03Web.ps1)：前端仅监听回环 `8765`，同源代理指向回环 `8010`；
- [`Start-WebTunnel.ps1`](../../deploy/windows/internal/Start-WebTunnel.ps1)：使用严格 Host Key 校验、固定密钥和 `-R 127.0.0.1:28765:127.0.0.1:8765`；
- [`Setup-JumpCaddy.ps1`](../../deploy/windows/jump/Setup-JumpCaddy.ps1)：固定 Caddy 2.11.4 与 SHA-512，生成 BCrypt 哈希，配置 `basic_auth`、`reverse_proxy` 和 ACME `shortlived`。

### 2.2 数据库安全边界

后端配置文件 [`db_config.py`](../../backend/db_config.py) 已核对：

- 允许的数据库名只有 `Employ26`；
- 目标地址为本机 PostgreSQL `127.0.0.1:5432`；
- 连接参数设置 `default_transaction_read_only=on`；
- 如果环境变量或配置误指向 `eps` 或其他数据库，应用在创建连接前直接失败；
- 查询层只接受单条 `SELECT`／`WITH`，拒绝写操作和多语句堆叠。

本阶段没有执行 schema 修改、迁移、刷新、写入、删除或连接上游 `eps` 数据库。下一阶段仍必须通过远端 SQL 会话重新证明数据库名、`default_transaction_read_only` 和 `transaction_read_only` 两个状态。

### 2.3 服务器只读基线

最近一次成功只读核查的结果如下：

| 主机 | 已确认事实 |
|---|---|
| 跳板机 | Windows Server 2019；仅 `127.0.0.1:22022` 监听；80、443、28765 无监听；没有 Caddy 进程、Employ26 公网任务或 `C:\ProgramData\Employ26` 目录 |
| 业务机 | Windows Server 2025；PostgreSQL 18 监听 `127.0.0.1:5432` 与 `[::1]:5432`；旧 API／新 API／Web 当时均未监听；现有 `Employ26-Backend`、`Employ26-CacheWarm`、`Employ26-Frontend` 任务为 `Ready`，没有 Employ26 服务 |
| 业务机隔离代码 | `D:\PythonProjects\EmployDashboard-research-workbench-v0.3` 存在，前端 `.next` 构建目录存在，运行时目录保存了 `health.json`、`registry.txt` 和历史 PID/日志证据 |

特别注意：现有三个任务的动作仍指向已不存在的 `D:\PythonProjects\Employ2-Dashboard` 旧目录。因此任务显示 `Ready` 不代表 v0.3 已运行；下一阶段必须新增独立任务或修复到当前隔离目录，并在变更前保存 XML 与 PID 基线。

### 2.4 公网连通性

从当前客户端对 `8.163.93.151` 的 TCP 探测结果：

- 22 端口曾出现瞬时超时，随后已验证密码 SSH 可登录；
- 22022、80、443、28765 最近探测均不可达；
- 80/443 不可达与 Caddy 尚未安装一致；
- 未修改安全组、防火墙、Caddy 或任何公网监听器。

## 3. 未完成事项

以下是“上线”仍必须完成并留下证据的门槛：

1. **业务机 v0.3 API/Web 启动**：新增持久化任务，确保 `8010` 与 `8765` 仅绑定 `127.0.0.1`，不停止旧 API `8000`，并验证 `/api/health`、`/workbench` 和 registry v2。
2. **数据库只读复核**：用业务机本地 PostgreSQL 会话确认当前数据库为 `Employ26`，并分别验证数据库默认只读和当前事务只读；保存不含密码的输出。
3. **独立 Web 隧道**：在业务机建立独立任务 `Employ26-v0.3-WebTunnel`，使用受限密钥把跳板机 `127.0.0.1:28765` 转到业务机 `127.0.0.1:8765`，不得改动既有 `22022` 管理隧道。
4. **跳板机受限密钥**：在修改前备份并核对 `sshd_config`／authorized keys，加入带 `restrict`、`port-forwarding` 和 `permitlisten="127.0.0.1:28765"` 的专用公钥；如果 OpenSSH 不支持这些限制，必须停在该门槛。
5. **Caddy staging**：下载并校验固定 Caddy 2.11.4，执行 `caddy validate`，先使用 Let’s Encrypt staging 与 `shortlived` profile；Caddy 只代理到 `127.0.0.1:28765`，并启用外层 Basic Auth。
6. **公网端口与证书**：从独立外部网络验证 80/443 可达、80 重定向到 HTTPS、证书 SAN 为公网 IP 且受浏览器信任；staging 未通过时不得切 production，也不得改用高位明文端口或自签名证书。
7. **生产切换与认证验收**：production 证书签发后验证无凭据 401、错误凭据 401、正确凭据页面 200、API health 200、registry v2，响应不泄露内部路径和端口。
8. **隔离、恢复与回滚**：证明 5432、8000、8010、8765、22022、28765 不对公网开放；只停止一次自有 WebTunnel/Caddy 做恢复测试；导出任务 XML、配置备份和精确回滚目标。
9. **浏览器验收与凭据交付**：完成桌面／移动固定视口、控制台、键盘和认证边界检查；凭据只通过临时安全渠道交付，不写 Git、文档、日志或命令行。
10. **文档回填与清理**：把每个门槛的命令、时间、结果和限制回填到 [`2026-08-11_PUBLIC-IP-DEPLOYMENT.md`](2026-08-11_PUBLIC-IP-DEPLOYMENT.md)，再决定是否提交阶段变更。

## 4. 下一阶段执行计划

### 阶段 A：恢复并验证业务服务

1. 重新建立双层 SSH 会话，先只读确认当前进程、任务 XML、目录权限和端口所有权。
2. 上传不含密码的 `Start-V03Api.ps1`、`Start-V03Web.ps1` 和 `Start-WebTunnel.ps1`，用 SHA-256 对比本地与远端文件。
3. 注册独立 v0.3 API/Web 任务；不复用或覆盖旧 `Employ26-Backend`／`Employ26-Frontend` 定义。
4. 启动 API，等待 health 200；再启动 Web，等待 `/workbench` 200 和 registry v2。
5. 重新执行数据库只读检查，确认只连接 `Employ26` 副本。

### 阶段 B：建立内部 Web 链路

1. 安装并验证专用受限公钥，保留原管理公钥和 22022 不变。
2. 启动 `Employ26-v0.3-WebTunnel`，确认跳板机只出现 `127.0.0.1:28765`。
3. 在跳板机本地请求 `/workbench` 与 registry，确认 200 与 v2。
4. 从跳板机非回环地址探测 28765，必须不可达。

### 阶段 C：Caddy staging 与公网门槛

1. 在跳板机安装固定版本 Caddy，核对 SHA-512 和版本。
2. 生成只含 BCrypt 哈希的 Caddyfile，运行 `caddy validate`。
3. 启动 staging Caddy，确认无认证 401、错误认证 401、正确认证通过。
4. 从外部网络确认 80/443 和 ACME challenge；任何安全组阻塞都在这里停止，不绕过安全边界。

### 阶段 D：生产证书、验收与交付

1. 仅切换 ACME production 配置并 graceful reload。
2. 验证证书、认证、页面、API、端口隔离和安全响应头。
3. 完成浏览器矩阵、恢复、回滚和任务持久化验证。
4. 回填验证账本，生成最终凭据交付说明；只有所有证据齐全后才能把状态改为“受保护公网试运行”。

## 5. 风险与注意事项

- 当前公网 IP 证书依赖外部 ACME 与安全组放行；不能把本地 `caddy validate` 当成证书签发成功。
- 业务机现有任务指向旧路径，直接启动它们可能失败或误操作旧目录；必须使用独立任务名和绝对路径。
- `Employ26` 是分析副本，但“副本”身份仍要在下一阶段通过数据库查询重新记录；不能仅凭配置文件推断。
- 测试阶段没有应用内登录。公网入口若启用，只能依赖 Caddy 外层 Basic Auth，并持续显示“测试环境／身份认证未启用”的产品边界。
- 不得把数据库密码、SSH 密码、私钥、Basic Auth 明文密码或完整连接串写入本文件、Git、任务 XML、环境文件、日志或聊天回复。

## 6. 交接判定

**阶段交付：可交付部署准备与验证计划。**

**上线判定：未完成。**

下一位执行者应从“阶段 A：恢复并验证业务服务”开始，不应重复修改旧原型、旧 API 8000 或原数据库，也不应以当前 `Ready` 任务状态推断 v0.3 已在线。

