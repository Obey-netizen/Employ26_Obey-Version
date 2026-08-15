# Employ26 v0.3 新 VPS 与双域名部署差异规范

| 字段 | 内容 |
|---|---|
| 文档编号 | DEPLOY-002 |
| 日期 | 2026-08-15 |
| 状态 | 用户已批准总体结构；书面规范待用户复核 |
| 基础规范 | DEPLOY-001《Employ26 v0.3 公网原始 IP 持久化部署设计》 |
| 当前项目 | `D:\PythonProjects\EmployDashboard-research-workbench-v0.3` |
| 公网服务器 | `207.56.8.8:23421`，Ubuntu 24.04.1 LTS |
| 公网域名 | `华南师范大学.monster`、`华南原神大学.monster` |
| 数据边界 | 继续使用本机 `Employ26` 只读分析副本；禁止数据库写入、迁移和物化视图刷新 |

## 1. 目的与适用范围

本规范记录用户在 2026-08-15 对 DEPLOY-001 的实施目标所作变更，并定义新 VPS、双中文域名、SSH 密钥、反向隧道和 Linux Caddy 的实施边界。

本规范只替换 DEPLOY-001 中以下内容：

- 公网入口由旧公网原始 IP 改为两个中文域名；
- 跳板机由旧 Windows Server 改为新 Ubuntu VPS；
- 公网 TLS 由原始 IP 短期证书改为域名自动 HTTPS；
- Caddy 持久化由 Windows 计划任务改为官方 Ubuntu 软件包与 systemd 服务；
- Web 反向隧道改为本机 Windows 到新 VPS 的独立受限 SSH 密钥连接；
- 新运行时文件改放 `C:\ProgramData\Employ26\Runtime`，不重新创建已归档的旧 runtime 目录。

DEPLOY-001 中产品定位、数据库只读、安全认证、日志隐私、健康检查、回滚、浏览器验收和不得重启整机等约束继续有效；与本规范冲突时以 DEPLOY-002 为准。

## 2. 已核查事实

### 2.1 本机与归档

- 当前正式实施仓库位于 `D:\PythonProjects\EmployDashboard-research-workbench-v0.3`，分支为 `feat/research-workbench-v1`；
- 当前仓库存在未跟踪的数据库探测和 Windows 部署文件，实施必须保留并逐项审查，不得覆盖或删除；
- 以下三个旧目录已移动到 `D:\PythonProjects\BEI`，源路径已不存在：
  - `EmployDashboard-research-workbench-v0.3-runtime`；
  - `EmployDashboard-redesign`；
  - `Employ26-v0.3-design-preview-20260809`；
- 旧 v0.3 测试 API、Web 和旧公网 Web 隧道已停止；旧 API、PostgreSQL 和既有管理隧道未停止；
- 本机存在名为 `Meta` 的全局隧道路由。它会把公网流量和 DNS 映射到 `28.0.0.0/8`，导致 SSH 无法与新 VPS 握手；
- 用户已批准一条仅存在于 `ActiveStore` 的临时主机路由：`207.56.8.8/32` 经物理网关 `222.200.135.129`、接口索引 `8` 直连。该路由重启后消失，不改变其他目标的路由。

### 2.2 新 VPS

- SSH：`root@207.56.8.8:23421`；
- SSH 服务端：OpenSSH 9.6p1，主机密钥指纹 `SHA256:8YbGztOJtyG54ONkQATTc3cO3NBC4DyMpQP4aT97KyE`；
- 操作系统：Ubuntu 24.04.1 LTS，Linux 6.8；
- 容量：约 7.7 GiB 内存、204 GiB 根分区可用空间；
- 当前监听端口只有 SSH `23421`；
- `80`、`443` 和计划使用的回环端口 `28765` 当前没有服务；
- Caddy、Nginx、Apache、Docker 和 Podman均未运行；
- SSH 已启用公钥认证，`/root/.ssh` 权限为 `0700`，当前没有 `authorized_keys`；
- SSH 密码认证和 root 登录当前启用。初次部署不得在没有独立控制台与已验证密钥回退路径时关闭密码认证；
- 未发现已启用的 UFW 或 nftables 规则管理工具。公网可达性仍需以 VPS 提供商防火墙和外部实测为准。

### 2.3 域名

| 中文域名 | Punycode | VPS 侧解析结果 |
|---|---|---|
| `华南师范大学.monster` | `xn--xkrsa875bzrciye600f.monster` | `207.56.8.8` |
| `华南原神大学.monster` | `xn--xkrsa0ti6rf4cf98d.monster` | `207.56.8.8` |

两个域名已从新 VPS 的正常公网 DNS 解析到目标地址，因此本次不需要域名注册商或 DNS API 凭据，也不修改 DNS 记录。本机 Meta Tunnel 返回的 `28.0.0.45` 和 `28.0.0.46` 只是隧道内部映射，不作为公网 DNS 证据。

## 3. 目标架构

```text
公网浏览器
  │
  │ HTTPS 443 / HTTP 80 跳转与 ACME
  ▼
华南师范大学.monster ─┐
                       ├─ Caddy / Ubuntu VPS 207.56.8.8
华南原神大学.monster ─┘    ├─ 自动 HTTPS
                            ├─ Basic Auth
                            └─ reverse_proxy 127.0.0.1:28765
                                          │
                                          │ VPS 回环监听
                                          │ 受限反向 SSH 隧道
                                          ▼
Windows 本机 127.0.0.1:8765 / Next.js
                     │
                     │ 同源 /api/* rewrite
                     ▼
Windows 本机 127.0.0.1:8010 / FastAPI
                     │
                     ▼
Windows 本机 127.0.0.1:5432 / PostgreSQL / Employ26 只读副本
```

两个域名提供同一套受保护的 Employ26 v0.3 测试入口，不按域名分割研究库、数据或角色。

## 4. 固定端口与公网边界

| 层级 | 地址 | 所有者 | 公网可达 |
|---|---|---|---|
| VPS SSH | `0.0.0.0:23421`、`[::]:23421` | OpenSSH | 是 |
| VPS HTTP | `0.0.0.0:80`、`[::]:80` | Caddy | 是 |
| VPS HTTPS | `0.0.0.0:443`、`[::]:443` | Caddy | 是 |
| VPS Web 隧道端 | `127.0.0.1:28765` | 受限 SSH 会话 | 否 |
| 本机 v0.3 Web | `127.0.0.1:8765` | Next.js | 否 |
| 本机 v0.3 API | `127.0.0.1:8010` | FastAPI | 否 |
| 本机旧 API | `127.0.0.1:8000` | 既有服务 | 否，保持现状 |
| 本机 PostgreSQL | `127.0.0.1:5432`、`[::1]:5432` | PostgreSQL 18 | 否 |

不得把 `28765`、`8765`、`8010`、`8000` 或 `5432` 绑定到公网接口。VPS 提供商防火墙只新增或保留 `80/TCP`、`443/TCP` 和既有管理入口 `23421/TCP`。

## 5. SSH 身份与密钥设计

使用两套独立 Ed25519 密钥，不复用用户密码，也不复用旧跳板机密钥。

### 5.1 管理密钥

- 用途：Codex 后续只读盘点、受控配置、验证和回滚；
- 本机路径：`C:\ProgramData\Employ26\SSH\admin_ed25519`；
- 服务器授权位置：`/root/.ssh/authorized_keys`；
- 私钥 ACL 只允许本机 `SYSTEM` 和 `Administrators`；
- known_hosts 固定保存新 VPS 主机密钥，严格主机校验，不使用 `StrictHostKeyChecking=no`；
- 管理密钥验证成功后，后续自动化不再读取或保存 root 密码；
- 本轮不自动关闭 root 密码登录。关闭密码认证属于单独的 SSH 加固变更，必须先确认用户拥有可用的控制台和独立密钥副本。

### 5.2 隧道密钥与专用账户

- VPS 创建无交互 shell 的专用账户 `employ26-tunnel`；
- 本机路径：`C:\ProgramData\Employ26\SSH\tunnel_ed25519`；
- 服务器授权项只允许端口转发，并以 `permitlisten="127.0.0.1:28765"` 限定反向监听；
- 禁止 PTY、代理转发、X11 转发和普通 shell；
- 保持 OpenSSH `GatewayPorts no`，隧道只能监听 VPS 回环地址；
- 隧道命令固定为 `127.0.0.1:28765` → 本机 `127.0.0.1:8765`；
- 隧道使用批处理模式、严格主机校验、连接超时、保活和 `ExitOnForwardFailure`。

## 6. 本机运行时与持久化

新部署不重新创建 `D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime`。运行文件固定在：

```text
C:\ProgramData\Employ26\Runtime
├─ config
├─ logs
├─ pids
├─ state
└─ rollback
```

密钥单独存放于：

```text
C:\ProgramData\Employ26\SSH
```

本机继续使用分层 Windows 计划任务：

- `Employ26-v0.3-API`：启动 `127.0.0.1:8010`；
- `Employ26-v0.3-Web`：启动 `127.0.0.1:8765`；
- `Employ26-v0.3-WebTunnel`：建立到 `207.56.8.8:23421` 的反向隧道；
- `Employ26-v0.3-Health`：执行分层健康检查和有限恢复。

现有同名任务在替换前必须导出 XML、核对进程所有权并保留回滚副本。脚本不得按端口盲目结束进程，不得修改旧 API、既有管理隧道或未知任务。

Next.js 必须在构建前固定：

```text
DASHBOARD_API_ORIGIN=http://127.0.0.1:8010
NEXT_PUBLIC_EMPLOY26_DEPLOYMENT_MODE=protected-public-ip
```

FastAPI 必须使用本机回环地址、`8010`、关闭非必要预热，并继续使用经过验证的 `Employ26` 只读数据库配置。数据库密码不得复制到 VPS。

## 7. VPS Caddy、TLS 与认证

### 7.1 安装与服务

- 使用 Caddy 官方 Ubuntu 稳定版软件源和官方 systemd 服务；
- 记录实际安装版本、仓库来源和安装时间；
- 配置修改前保存上一份可用配置；
- 每次变更先运行 `caddy validate`，通过后使用平滑 reload；
- Caddy 上游固定为 `127.0.0.1:28765`；
- 上游不可达时返回受控 `502/503`，不得绕过认证或改为直接暴露内部端口。

官方依据：

- <https://caddyserver.com/docs/install>
- <https://caddyserver.com/docs/quick-starts/https>
- <https://caddyserver.com/docs/caddyfile/directives/reverse_proxy>
- <https://caddyserver.com/docs/caddyfile/directives/basic_auth>

### 7.2 域名与 HTTPS

Caddyfile 使用 Punycode 域名，避免运行时 IDN 编码差异：

```text
xn--xkrsa875bzrciye600f.monster
xn--xkrsa0ti6rf4cf98d.monster
```

Caddy 自动申请并续期受浏览器信任的域名证书，自动将 HTTP 跳转到 HTTPS。证书申请前必须确认外部 `80` 和 `443` 可达；若 ACME 失败，不退化为自签名证书或公网明文 HTTP。

### 7.3 外层认证

- 两个域名共享同一个 Basic Auth 门槛；
- 用户名固定为 `employ26`；
- 密码使用密码学安全随机源生成，服务器只保存 Caddy 支持的哈希；
- 明文凭据不进入 Git、Caddyfile、shell 历史、服务器日志或项目文档；
- 明文凭据仅通过本机当前用户可读的临时文件交付，用户确认保存到密码管理器后再删除；
- 页面和 `/api/*` 都必须受认证保护；未认证请求必须返回 `401`，不能到达 Next.js 或 FastAPI；
- 界面继续准确显示“公网受保护试运行 · 应用内身份认证尚未启用”。

## 8. 安全响应头与日志

Caddy 至少设置并验证：

- `X-Content-Type-Options: nosniff`；
- `X-Frame-Options: DENY`；
- `Referrer-Policy: no-referrer`；
- `X-Robots-Tag: noindex, nofollow, noarchive`；
- HSTS 只在 HTTPS 浏览器验证通过后启用，不使用 `includeSubDomains`；
- 不添加未经当前 Next.js 实测的严格 CSP。

VPS 和本机日志不得记录：

- SSH、Basic Auth 或数据库密码；
- `Authorization`、Cookie 或私钥；
- 完整招聘明细、人工研判正文、导出内容或完整查询结果。

日志按组件分目录，默认保留 14 天；清理只能作用于已经解析并验证的专用日志根目录。

## 9. 实施顺序

1. 再次核对本机 Git、端口、任务、服务、数据库只读状态和临时主机路由；
2. 生成并保护管理密钥，使用一次性内存密码将公钥加入 root 授权，验证密钥登录；
3. 后续连接改用管理密钥，不再使用 root 密码；
4. 创建 VPS 隧道专用账户和受限授权密钥，验证普通 shell 不可用、指定转发可用、其他监听不可用；
5. 测试驱动调整现有 Windows 部署配置，使运行根目录改为 `C:\ProgramData\Employ26\Runtime`，公网服务器改为 `207.56.8.8:23421`；
6. 运行后端测试、Python 编译、前端部署测试、TypeScript、ESLint 和 Next.js 正式构建；
7. 导出并受控替换本机 v0.3 API、Web、WebTunnel 和 Health 任务；
8. 验证 PostgreSQL → API → Web → VPS 回环隧道的内部健康链；
9. 使用 Caddy 官方仓库安装稳定版，生成 Basic Auth 哈希，渲染并验证双域名配置；
10. 启动 Caddy，验证自动 HTTPS、HTTP 跳转、认证、代理和安全响应头；
11. 从不经过 Meta Tunnel 的外部网络验证两个域名；
12. 完成 Landing、工作台、同源 API、三个固定研究场景、六视口、键盘、200% 缩放和 reduced-motion 验收；
13. 验证 API、Web、隧道和 Caddy 的组件级恢复；整机重启仍需用户单独授权；
14. 回填验证记录、运维手册、变更记录和提交映射，并交付外层认证凭据。

## 10. 失败与回滚

出现以下任一情况立即停止扩展实施并回滚对应层：

- SSH 主机密钥与已记录指纹不一致；
- 管理密钥验证失败或密码被写入磁盘、日志、Git；
- 隧道账户可以取得普通 shell，或能监听 `127.0.0.1:28765` 之外的地址；
- VPS 的 `28765` 可从公网访问；
- 本机 `8010`、`8765`、`5432` 或旧 `8000` 被改成公网监听；
- 数据库只读标志失效；
- Caddy 配置未通过验证、证书申请失败或未认证请求到达上游；
- 两个域名指向不同内容或错误项目；
- 新任务影响旧 API、既有管理隧道或其他项目；
- 日志泄露秘密或研究敏感内容。

回滚顺序：

1. 停止并禁用 Caddy，恢复上一份配置；
2. 停止新 WebTunnel 任务，确认 VPS 回环端口消失；
3. 恢复本机任务 XML 和原进程所有权；
4. 保留旧 API、PostgreSQL、既有管理隧道和 `D:\PythonProjects\BEI` 归档；
5. 移除本次临时 `207.56.8.8/32` 活动路由时，先确认不再需要从本机会话访问 VPS；
6. 不删除日志和证据，不执行 Git reset、数据库写入、服务器重启或未知服务清理。

## 11. 完成标准

只有以下条件都有当前证据时，才能写成“公网受保护试运行入口已完成”：

- 两个中文域名均使用受信任 HTTPS，HTTP 正确跳转；
- 未认证页面和 API 返回 `401`，认证后 Landing、工作台与同源 API 正常；
- VPS 公网只新增 `80`、`443`，`28765` 仅回环监听；
- 本机数据库、API 和 Web 保持回环监听，数据库持续只读；
- 管理连接和 Web 隧道均使用独立密钥，不再依赖已提供的 root 密码；
- 本机 API、Web、隧道与 VPS Caddy 具有可恢复的持久化运行机制；
- 两个域名显示同一正确项目，不显示其他历史项目；
- 三个研究场景、六个固定视口、键盘、原生 200% 缩放和 reduced-motion 有实际记录；
- 凭据、日志、回滚和运维手册已交付；
- 未执行的整机重启必须明确写成“待用户单独授权”，不得冒充通过。

## 12. 非目标与未授权事项

- 不把数据库或完整招聘明细复制到 VPS；
- 不实施正式应用账号、角色授权或公开匿名访问；
- 不修改两个域名以外的 DNS；
- 不修改历史原型或 `D:\PythonProjects\BEI` 内归档；
- 不向未知 Git 远端 push，不合并或强推主分支；
- 不执行数据库 DDL、DML、迁移或物化视图刷新；
- 不关闭 root 密码认证，除非用户另行批准 SSH 加固；
- 不重启 Windows 主机或 Ubuntu VPS，除非用户另行批准整机恢复演练。
