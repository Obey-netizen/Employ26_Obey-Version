# Employ26 v0.3 新 VPS 双域名部署验证记录

日期：2026-08-15（Asia/Shanghai）

决策：DEPLOY-002

分支：`feat/research-workbench-v1`

## 结论

当前项目已通过受保护的公网 HTTPS 入口运行：

- `https://华南师范大学.monster/`
- `https://华南原神大学.monster/`

两个入口均由 Caddy 执行外层 Basic Auth，未认证请求不能到达 Next.js/FastAPI。应用身份认证仍未实现，因此本部署只属于“有外层访问保护的测试运行环境”。

## 实际架构

```text
公网 80/443
  -> Ubuntu Caddy + Basic Auth
  -> VPS 127.0.0.1:28765
  -> 受限反向 SSH 隧道
  -> Windows 127.0.0.1:8765 Next.js
  -> Windows 127.0.0.1:8010 FastAPI
  -> Windows 127.0.0.1:5432 Employ26（应用会话强制只读）
```

## 文件夹归档

只处理了用户指定的三个目录。原路径均已不存在，目标均位于 `D:\PythonProjects\BEI`：

- `EmployDashboard-research-workbench-v0.3-runtime`
- `EmployDashboard-redesign`
- `Employ26-v0.3-design-preview-20260809`

当前 worktree 的 Git 公共元数据链接已通过 `git worktree repair` 修复；归档仓库中的既有用户修改得到保留。测试产生的临时旧运行目录内容已移入归档目录，未重新建立旧运行根目录。

## 身份与密钥

- 服务器主机密钥已按预先核准的 RSA SHA-256 指纹固定。
- 管理密钥：Ed25519，指纹 `SHA256:HVBCf0GqA4BGW0hJW8ckWjHOzPymnKGEGqnlH/Aki00`。
- 隧道密钥：Ed25519，指纹 `SHA256:u6OYC8KQyhceIFpsFJRK6HqUQhu5xKR9ZO+1ozV3Bq0`。
- 两个私钥 ACL 均仅允许 `SYSTEM` 与 `BUILTIN\Administrators` 完全控制。
- `employ26-tunnel` 使用锁定密码和 `/usr/sbin/nologin`；授权键仅允许端口转发及 `127.0.0.1:28765` 监听。
- 已验证：管理密钥可免密登录；隧道密钥不能作为 root 登录；隧道账户不能执行 shell；28765 可监听而 28766 被拒绝。
- 用户提供的 SSH 密码只用于首次安装管理公钥，随后从进程环境清除，未保存到文件、Git 或文档。
- 未修改 root 密码登录策略。

## 本机持久化与健康

四个计划任务均已启用：

| 任务 | 状态 | 最近结果 |
|---|---|---:|
| `Employ26-v0.3-API` | Running | `267009`（任务持续运行） |
| `Employ26-v0.3-Web` | Running | `267009`（任务持续运行） |
| `Employ26-v0.3-WebTunnel` | Running | `267009`（任务持续运行） |
| `Employ26-v0.3-Health` | Ready | `0` |

任务 XML 备份位于 `C:\ProgramData\Employ26\Runtime\rollback\tasks`。运行状态、日志和健康文件位于 `C:\ProgramData\Employ26\Runtime`，没有重新使用已归档的 D 盘运行目录。

健康文件在 2026-08-15 11:46（UTC+8）确认：PostgreSQL、API OpenAPI、API 注册表、网页工作台、同源注册表和本地监听器全部健康。监听地址为：

- PostgreSQL：`127.0.0.1/::1:5432`
- FastAPI：`127.0.0.1:8010`
- Next.js：`127.0.0.1:8765`

原有管理隧道进程 PID 12780 保持运行，目标仍为旧管理主机的 22022；本部署没有停止或替换它。部署前旧 API 8000 已不在监听，因此未创建或修改该服务。

## 数据库只读边界

服务器对 postgres 超级用户的全局默认值不是本应用的安全边界。项目实际连接通过 psycopg 参数 `-c default_transaction_read_only=on` 强制每个应用会话只读。

使用与应用相同的 `db.fetch_rows()` 连接方式执行唯一一条状态 `SELECT`，实际结果：

```text
database=Employ26
default_transaction_read_only=on
transaction_read_only=on
```

没有执行 DDL、DML、迁移、物化视图刷新或数据库配置修改。

## VPS、TLS 与访问保护

- 系统：Ubuntu 24.04.1 LTS；主机名 `Syraga`。
- Caddy：官方 stable 仓库，`v2.11.4`；systemd 状态 `enabled`、`active`。
- Caddy 管理端点显式固定为 `127.0.0.1:2019`，以隔离服务器原有 `/etc/hosts` 缺少 localhost 映射的问题。
- 公网 DNS 在 VPS 上均解析为 `207.56.8.8`。
- `127.0.0.1:28765` 由 sshd 监听；不存在 `0.0.0.0:28765` 或 `[::]:28765`。
- Windows 外部连通性核查：80、443、23421 可达；28765、8010、8765 不可达。
- Caddy 日志中 `Authorization:`/`Cookie:` 明文匹配数为 0。

证书：

| 域名（Punycode） | 颁发者 | 有效期（UTC） |
|---|---|---|
| `xn--xkrsa875bzrciye600f.monster` | Let's Encrypt YE1 | 2026-08-15 至 2026-11-13 |
| `xn--xkrsa0ti6rf4cf98d.monster` | Let's Encrypt YE2 | 2026-08-15 至 2026-11-13 |

每个证书的 SAN 均包含对应域名，curl 使用系统信任链验证通过。

## HTTP 验证矩阵

两个域名的 `/`、`/workbench`、`/api/research/registry` 均满足：

- 未认证：401；
- 已认证：200；
- 注册表内容包含 `research-registry-2026-08-11-v2`；
- 页面内容为真实 HTML；
- `X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy: no-referrer`、`X-Robots-Tag: noindex, nofollow, noarchive` 均存在；
- HTTP 入口返回 308 并跳转到对应 HTTPS 域名。

## 质量门

2026-08-15 部署后重新执行：

- 部署配置契约：15 项通过；
- 本机脚本与任务契约：7 项通过；
- Linux/VPS/Caddy 行为测试：通过；
- 后端 unittest：15/15 通过；
- Python `compileall`：通过；
- 前端部署文案测试：2/2 通过；
- TypeScript `tsc --noEmit`：通过；
- ESLint：通过；
- 本次运行所用 Next.js 16.2.9 Webpack 生产构建：部署启动前已通过，共 21 条路由。

## 凭据交付

Basic Auth 用户名为 `employ26`。随机密码仅保存在当前管理员可读文件：

`C:\Users\Administrator\AppData\Local\Employ26\credentials\public-basic-auth.txt`

ACL 实测只有 `WIN-CDI9LOJ3C9O\Administrator: FullControl`。文件不在 Git 中，文档不记录密码内容。用户把凭据保存到密码管理器并确认后，方可删除该交付文件。

## 未执行与限制

- 未获单独授权，因此没有重启 Windows 或 VPS；只能确认任务和 systemd 自启动定义正确，不能声称整机重启恢复演练已通过。
- 没有关闭 root 密码登录。
- 当前工具没有普通图形浏览器实例，因此六视口、键盘、200% 缩放、reduced-motion 和三套科研场景的普通浏览器人工验收仍待用户执行。
- 未经普通浏览器确认，没有启用 HSTS。
- 没有执行 Git push 或 merge。
