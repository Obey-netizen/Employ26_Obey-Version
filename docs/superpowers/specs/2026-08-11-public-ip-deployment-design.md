# Employ26 v0.3 公网原始 IP 持久化部署设计

| 字段 | 内容 |
|---|---|
| 文档编号 | DEPLOY-001 |
| 日期 | 2026-08-11 |
| 状态 | 用户已批准设计，等待书面规范复核与实施计划 |
| 目标公网入口 | `https://8.163.93.151/` |
| 正式代码分支 | `feat/research-workbench-v1` |
| 部署形态 | 公网原始 IP、受信任 HTTPS、外层认证、反向 SSH 隧道、内部服务回环监听 |
| 数据库边界 | 只连接 `Employ26` 分析副本；禁止数据库写入、迁移和物化视图刷新 |

## 1. 决策与授权

用户在 2026-08-11 依次确认：

1. 最终需要把 Employ26 v0.3 成功部署到服务器；
2. 选择公网访问；
3. 暂不使用 `华南原神大学.monster`，不修改该域名现有 DNS；
4. 直接使用跳板机公网地址 `8.163.93.151`；
5. 批准“Caddy + Let’s Encrypt 短期 IP 证书 + 浏览器外层认证 + 独立反向 SSH 隧道”架构；
6. 批准持久化启动、分层健康检查、故障恢复、日志隐私、测试、回滚和完成标准。

本授权允许为完成该设计而实施可审计、可回滚的服务器部署。它不授权：

- 推送到未知外部 Git 远端；
- 合并或强推主分支；
- 修改历史原型；
- 写入 `Employ26` 或上游 `eps` 数据库；
- 在网页内提供任意 SQL、源代码编辑或部署能力；
- 绕过 HTTPS 或外层身份验证开放无登录应用；
- 未经单独确认重启跳板机或业务服务器。

## 2. 已核查的服务器事实

### 2.1 业务服务器

- 主机名：`WIN-CDI9LOJ3C9O`；
- 正式隔离仓库：`D:\PythonProjects\EmployDashboard-research-workbench-v0.3`；
- 运行时目录：`D:\PythonProjects\EmployDashboard-research-workbench-v0.3-runtime`；
- PostgreSQL 18：`D:\PostgreSQL\18\pgsql`；
- 数据目录：`D:\PGData`；
- PostgreSQL 当前没有注册 Windows 服务；
- 旧 API `127.0.0.1:8000`、v0.3 API `127.0.0.1:8010`、v0.3 前端 `127.0.0.1:8765` 已验证可以同时运行；
- 数据库 `Employ26` 的 `default_transaction_read_only` 与查询事务 `transaction_read_only` 已验证为 `on`；
- 现有三个 `Employ26-*` 计划任务指向不存在的 `D:\PythonProjects\Employ2-Dashboard`，不能复用；
- Windows 任务计划服务正常，当前维护账户具备管理员权限；
- Windows 防火墙配置在本轮只读核查中保持现状，不因本部署批量启用、停用或重置。

### 2.2 现有管理反向隧道

- 业务服务器已有 `TargetB-ReverseSsh-Auto` 开机任务；
- 该任务使用专用 Ed25519 密钥、批处理模式、严格主机校验、连接超时和 SSH 保活；
- 它把业务服务器 `127.0.0.1:22` 映射到跳板机 `127.0.0.1:22022`；
- 跳板机的 `22022` 只绑定回环地址；
- 该隧道是现有管理入口，正式 Web 部署不得修改、停止或复用其监听端口。

### 2.3 跳板机

- 主机名：`iZvx7wsl24vxr8Z`；
- 操作系统：Windows Server 2019 Datacenter 64 位；
- 公网地址：`8.163.93.151`；
- `80` 与 `443` 当前无监听进程；
- 未安装 Nginx、Caddy、Apache 或 Traefik；
- 没有可用 WSL；
- 系统存在 Docker 客户端，但本设计不依赖其容器运行状态；
- Windows 防火墙配置文件当前关闭；本部署不以批量改变防火墙状态替代阿里云安全组边界；
- 公网 `80`／`443` 是否已获阿里云安全组放行必须在证书测试前从外部网络实测。

### 2.4 域名事实

- `华南原神大学.monster` 的 Punycode 是 `xn--xkrsa0ti6rf4cf98d.monster`；
- 公共 HTTPS DNS 解析器核对到该域名当前 A 记录为 `207.56.2.71`；
- 现有 HTTP 会跳转到 HTTPS，HTTPS 当前返回 Nginx `502 Bad Gateway`；
- 用户明确暂不使用该域名，因此本设计不修改 DNS、不覆盖现有域名入口，也不把域名证书纳入部署完成条件。

## 3. 目标与非目标

### 3.1 目标

通过公网原始 IP 提供一个受浏览器信任、受外层身份验证保护、服务器重启后可恢复的 Employ26 v0.3 入口：

```text
https://8.163.93.151/
```

同时保证：

- PostgreSQL、旧 API、新 API、新前端和内部隧道端口不直接暴露公网；
- 未认证请求不能到达 Next.js 页面或 FastAPI；
- 数据库连接持续只读；
- 现有旧 API `8000` 与管理隧道 `22022` 不被替换；
- 证书、服务、任务、日志、健康检查和回滚都可审计；
- 页面准确显示“公网受保护试运行 · 应用内身份认证尚未启用”。

### 3.2 非目标

- 本阶段不实施正式应用账号、项目权限、单点登录、多人审计或角色授权；
- 不把 HTTP Basic Auth 表述为应用内权限系统；
- 不开放公众注册或匿名浏览；
- 不重做历史兼容页面；
- 不建设全国、省际或区县分析；
- 不引入生成式 AI 自动结论；
- 不把原始招聘信息记录数写成真实岗位数；
- 不把部署维护操作放进网页；
- 不承诺无停机数据库切换；
- 不在本设计中合并或删除旧正式目录。

## 4. 总体架构

```text
公网浏览器
  │
  │ HTTPS 443
  │ Let’s Encrypt shortlived IP certificate
  │ Caddy basic_auth
  ▼
跳板机 8.163.93.151
  │ Caddy → 127.0.0.1:28765
  │
  │ 独立反向 SSH 隧道
  ▼
业务服务器 127.0.0.1:8765
  │ Next.js 16 正式构建
  │ /api/* rewrite
  ▼
业务服务器 127.0.0.1:8010
  │ FastAPI 只读确定性查询
  ▼
业务服务器 127.0.0.1:5432
  │ PostgreSQL 18 / Employ26
  │ default_transaction_read_only=on
  ▼
只读分析副本
```

所有内部链路保持回环监听。公网入口只落在跳板机 Caddy。

## 5. 固定端口与进程所有权

| 层级 | 地址 | 进程／任务 | 公网可达 | 约束 |
|---|---|---|---|---|
| 跳板机 HTTP | `0.0.0.0:80` | `Employ26-v0.3-Caddy` | 是 | 仅 ACME 验证和跳转 HTTPS |
| 跳板机 HTTPS | `0.0.0.0:443` | `Employ26-v0.3-Caddy` | 是 | 证书和外层认证生效后才转发 |
| 跳板机 Web 隧道端 | `127.0.0.1:28765` | `Employ26-v0.3-WebTunnel` | 否 | 只供 Caddy 上游访问 |
| 跳板机管理隧道端 | `127.0.0.1:22022` | 现有 SSHD 会话 | 否 | 保持现状 |
| 业务服务器旧 API | `127.0.0.1:8000` | 旧正式 API | 否 | 保留，不替换 |
| 业务服务器 v0.3 API | `127.0.0.1:8010` | `Employ26-v0.3-API` | 否 | 只读 API |
| 业务服务器 v0.3 前端 | `127.0.0.1:8765` | `Employ26-v0.3-Web` | 否 | 正式 Next.js 构建 |
| PostgreSQL | `127.0.0.1:5432`、`[::1]:5432` | `Employ26-PostgreSQL18` | 否 | 不修改监听范围 |

部署脚本不得只按端口停止进程。停止或替换前必须同时核对 PID、可执行文件、命令行、工作目录和任务／服务所有权。

## 6. TLS 与证书

### 6.1 证书来源

Let’s Encrypt 已在 2026-01-15 宣布短期证书和 IP 地址证书正式可用：

- 支持 IPv4 和 IPv6；
- IP 地址证书必须使用 `shortlived` ACME profile；
- 证书有效期为 160 小时，略多于 6 天；
- 只能使用 HTTP-01 或 TLS-ALPN-01 验证，不能使用 DNS-01 验证 IP 所有权；
- 自动续期不是增强项，而是上线前置条件。

官方依据：

- [Let’s Encrypt：6-day and IP Address Certificates are Generally Available](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability.html)
- [Let’s Encrypt：Six-Day and IP Address Certificates Available in Certbot](https://letsencrypt.org/2026/03/11/shorter-certs-certbot.html)
- [Caddy：Automatic HTTPS](https://caddyserver.com/docs/automatic-https)
- [Caddy：TLS directive and ACME profile](https://caddyserver.com/docs/caddyfile/directives/tls)

### 6.2 Caddy 策略

本设计使用 Caddy 自带 ACME 客户端，不引入 Certbot、WSL 或 Linux 容器。Caddy 配置必须：

- 显式把站点标识设为 `8.163.93.151`；
- 显式选择 Let’s Encrypt ACME issuer；
- 显式指定 `profile shortlived`；
- Caddy 官方当前把 ACME profile 支持标记为实验性接口，因此必须固定经 staging 验证的 Caddy 版本，不得在无人值守状态下自动升级；
- 先使用 Let’s Encrypt staging 目录验证挑战链路；
- staging 成功后才切换 production；
- 保留 Caddy 数据目录以保存 ACME 账户、证书和续期状态；
- 证书私钥 ACL 只允许 SYSTEM 和 Administrators；
- 在证书剩余有效期低于 72 小时时进入警告；
- 在剩余有效期低于 24 小时时进入严重故障，不继续写成正常部署；
- 续期完成后验证新证书主题、颁发者、有效期和 Caddy 实际加载状态。

如果 Caddy 当前稳定版不能可靠完成 IP `shortlived` profile 的 staging 申请，部署在该门槛停止，不退化为自签名证书或明文 HTTP。

## 7. 外层身份验证与凭据

### 7.1 认证方式

Caddy 在所有反向代理路由之前执行 `basic_auth`：

- 用户名固定为 `employ26`；
- 密码使用密码学安全随机源生成；
- 密码至少包含 24 个随机字符并提供不低于 128 位有效熵；
- Caddy 只保存 BCrypt 哈希；
- `Authorization` 头不传入访问日志；
- 未认证和错误认证都返回 `401`；
- 认证失败响应不包含内部端口、服务版本、路径或堆栈；
- `/api/*` 与页面使用同一认证门槛，不能绕过页面直接访问 API；
- ACME 挑战由 Caddy 的自动 HTTPS 处理，不被业务 Basic Auth 阻断。

### 7.2 明文凭据交付

- 明文密码不进入 Git、项目文档、Caddyfile、环境变量、命令行或服务器日志；
- 服务器只接收 BCrypt 哈希；
- 明文凭据写入本机工作区外层的临时私密目录，不写进正式仓库；
- 临时文件 ACL 只允许当前 Windows 用户；
- 用户保存凭据后删除临时文件；
- 后续轮换生成新哈希并平滑重载 Caddy，不复用 SSH、数据库或 Windows 密码。

### 7.3 产品文案边界

公网构建使用部署模式 `protected-public-ip`。页面持续显示：

```text
公网受保护试运行 · 应用内身份认证尚未启用
```

维护中心不得继续显示“尚未部署”，应区分：

- 公网受保护入口已经部署；
- Caddy 外层认证已经启用；
- 应用内账号、服务端角色授权和正式下载授权尚未启用；
- 维护中心页面仍不是实时监控，除非相应数据确实接入。

## 8. 持久化运行

### 8.1 PostgreSQL

使用 PostgreSQL 官方 `pg_ctl register` 注册 Windows 服务：

```text
Employ26-PostgreSQL18
```

要求：

- 继续使用 `D:\PGData`，不初始化、不复制、不迁移集群；
- 服务设为 Automatic Delayed Start；
- 注册前记录当前 PID、控制数据、启动参数、日志和 ACL；
- 服务账户必须对 PostgreSQL 程序和 `D:\PGData` 拥有最小必需权限；
- 配置服务失败恢复，但设置冷却时间，避免快速循环；
- 切换窗口会短暂停止数据库，必须先确认旧 API、新 API 和导出任务没有活动写操作；
- 切换后重新验证数据库、只读标志、5432 监听和两个 API 健康；
- 未获得单独重启授权前不重启业务服务器。

### 8.2 v0.3 API

计划任务名称：

```text
Employ26-v0.3-API
```

要求：

- SYSTEM 服务账户；
- 开机触发；
- 直接跟踪保持前台运行的启动包装器和 Python 子进程；
- 工作目录固定为正式仓库 `backend`；
- 主机固定 `127.0.0.1`，端口固定 `8010`；
- 显式关闭非必需预热；
- 显式使用生产所需的测试空间与只读数据库配置；
- 任务失败后按冷却时间重试；
- 日志写入独立运行时目录；
- 健康检查必须包含 `/health`、OpenAPI 路由和注册表版本 `research-registry-2026-08-11-v2`。

### 8.3 v0.3 前端

计划任务名称：

```text
Employ26-v0.3-Web
```

要求：

- SYSTEM 服务账户；
- 开机触发；
- 直接跟踪保持前台运行的 Node 进程；
- 工作目录固定为正式仓库 `frontend`；
- 主机固定 `127.0.0.1`，端口固定 `8765`；
- 构建前固定 `DASHBOARD_API_ORIGIN=http://127.0.0.1:8010`；
- 构建时固定部署模式 `protected-public-ip`；
- 使用通过 TypeScript、ESLint 和 Next.js Webpack 正式构建的产物；
- `/workbench` 必须返回 200；
- 同源 `/api/research/registry` 必须返回 v2，证明没有落到旧 `8000`。

### 8.4 独立 Web 隧道

计划任务名称：

```text
Employ26-v0.3-WebTunnel
```

要求：

- 创建独立 Ed25519 密钥，不复用用户密码；
- 私钥只允许 SYSTEM 和 Administrators；
- 跳板机授权项限制为所需端口转发能力；
- 批处理模式、严格主机校验、专用 known_hosts、连接超时、保活和 `ExitOnForwardFailure` 全部启用；
- 固定转发 `127.0.0.1:28765` → 业务服务器 `127.0.0.1:8765`；
- 跳板机监听只允许 `127.0.0.1`；
- 不修改 `GatewayPorts`；
- 不修改或停止现有 `TargetB-ReverseSsh-Auto`；
- 隧道失败只重启本任务，不重启管理隧道、数据库、API 或前端。

### 8.5 Caddy

计划任务名称：

```text
Employ26-v0.3-Caddy
```

固定目录：

```text
C:\ProgramData\Employ26\Caddy
```

要求：

- 从 Caddy 官方发布渠道下载固定版本；
- 记录下载 URL、版本和 SHA-256；
- 下载文件验证后才替换运行版本；
- Caddyfile、数据、配置、日志和历史可用配置分目录保存；
- 使用 SYSTEM 服务账户的开机任务直接运行 Caddy 主进程；
- `caddy validate` 通过后才能启动或重载；
- 优先平滑重载；
- 监听 `80` 与 `443`，上游固定 `127.0.0.1:28765`；
- Caddy 运行但上游失败时返回通用 `503`；
- Caddy 配置或 TLS 失败时不开放未经认证的替代入口。

## 9. 网络与安全边界

正式公网仅开放：

- `80/TCP`：ACME HTTP-01 和 HTTPS 跳转；
- `443/TCP`：受信任 HTTPS 与外层认证；
- 现有 SSH 管理入口：保持当前阿里云安全组和 SSHD 配置，不在本设计中扩大。

明确禁止公网开放：

- `5432` PostgreSQL；
- `8000` 旧 API；
- `8010` v0.3 API；
- `8765` v0.3 前端；
- `22022` 跳板机回环管理隧道端；
- `28765` 跳板机回环 Web 隧道端。

阿里云安全组必须以外部网络实测为准。Windows 本机防火墙当前关闭，本轮不批量改变其状态，以免中断其他未知服务；安全组和实际监听进程共同构成端口边界。

## 10. 安全响应头与代理行为

Caddy 必须设置并验证：

- HTTP 自动跳转 HTTPS；
- `X-Content-Type-Options: nosniff`；
- `X-Frame-Options: DENY`；
- `Referrer-Policy: no-referrer`；
- `X-Robots-Tag: noindex, nofollow, noarchive`；
- 仅在浏览器验证无回归后设置适合原始 IP 的 HSTS，不使用 `includeSubDomains`；
- 不添加未经 Next.js 实测的严格 CSP；
- 保留正确的 `Host`、`X-Forwarded-For`、`X-Forwarded-Proto` 与请求 ID；
- 不信任来自公网客户端伪造的转发头；
- 不缓存包含研究对象、样本或人工研判的动态响应；
- 设置合理的连接、读写和上游超时；
- 上传、导出和长查询超时不得暗中改变统计口径。

## 11. 日志与隐私

日志类别：

- PostgreSQL 启动与恢复日志；
- v0.3 API stdout／stderr；
- v0.3 前端 stdout／stderr；
- Web 隧道状态日志；
- Caddy 错误日志；
- Caddy 最小访问日志；
- 健康检查与恢复动作日志。

所有日志必须：

- 使用明确的 Employ26 专用目录；
- 采用时间或大小轮换；
- 默认保留 14 天；
- 清理只作用于已解析并校验的专用日志根目录；
- 不记录 `Authorization`；
- 不记录 Cookie；
- 不记录数据库密码或连接 URL；
- 不记录完整招聘明细、导出内容、人工研判正文或完整查询结果；
- 不提交 Git；
- 错误页不显示堆栈、内部路径、内部端口、数据库标识或服务账户。

## 12. 健康检查与故障恢复

### 12.1 分层健康链

```text
PostgreSQL pg_isready + 只读标志
  ↓
v0.3 API /health + registry v2
  ↓
v0.3 前端 /workbench + 同源 registry v2
  ↓
跳板机 127.0.0.1:28765
  ↓
Caddy 本机 HTTPS + 证书状态
  ↓
外部 https://8.163.93.151/
```

### 12.2 恢复规则

- 单次失败只记录，不立即重启；
- 连续 3 次失败才恢复对应层；
- 健康检查间隔 60 秒；
- 同一组件两次自动重启之间至少间隔 5 分钟；
- 30 分钟内自动恢复超过 3 次时停止自动重启并进入人工诊断；
- PostgreSQL 正常时，前端或隧道故障不得重启数据库；
- API 正常时，前端故障只恢复前端；
- Web 隧道故障只恢复 `Employ26-v0.3-WebTunnel`；
- Caddy 上游失败返回通用 `503`；
- 证书剩余有效期低于 72 小时告警，低于 24 小时视为严重故障；
- 自动恢复脚本不得执行数据库写入、Git 重置、代码更新或依赖安装。

## 13. 部署与切换顺序

1. 记录本地、业务服务器和跳板机的 Git、进程、端口、任务、服务、磁盘、时间和网络基线；
2. 导出所有将接触的 Windows 任务和服务配置；
3. 验证正式仓库干净、服务器 HEAD 与本地目标提交一致；
4. 以测试驱动方式实现并验证部署脚本、配置渲染、所有权检查和回滚；
5. 运行后端单元测试、Python 编译、TypeScript、ESLint 和 Next.js Webpack 正式构建；
6. 在业务服务器注册 PostgreSQL、API、前端和 Web 隧道的持久化运行机制；
7. 验证内部健康链，不开放公网；
8. 在跳板机下载、校验并安装固定版本 Caddy；
9. 生成独立 Basic Auth 密码和 BCrypt 哈希；
10. 验证 Caddy 配置并先使用 Let’s Encrypt staging；
11. 从外部网络验证 80／443 与 staging 挑战；
12. 切换 Let’s Encrypt production `shortlived` profile；
13. 验证未认证请求为 `401`，认证请求为 `200`；
14. 验证证书主题、颁发者、链、有效期和浏览器信任；
15. 验证 Landing、工作台、同源 API 和三个真实研究场景；
16. 验证内部端口仍不公网可达；
17. 完成六个固定视口、键盘、原生 200%、reduced-motion、图表表格替代和控制台验收；
18. 在用户单独确认后执行受控重启恢复演练；
19. 回填部署、验证、版本、提交映射、凭据交付和恢复手册。

如果阿里云安全组没有放行 80／443，实施在第 11 步停止并保留内部部署状态；不得改用高位明文 HTTP 冒充正式入口。

## 14. 回滚

### 14.1 回滚触发条件

- staging 或 production IP 证书申请失败；
- 证书不能自动续期；
- 未认证请求到达上游；
- 内部端口意外公网可达；
- 新持久化任务影响旧 API 或管理隧道；
- 数据库只读边界不再成立；
- 正式构建、真实查询或浏览器关键流程失败；
- 日志泄露认证信息、完整样本或数据库秘密。

### 14.2 回滚顺序

1. 停止并禁用 `Employ26-v0.3-Caddy`；
2. 确认公网 `80`／`443` 不再由 Employ26 监听；
3. 停止并禁用 `Employ26-v0.3-WebTunnel`；
4. 恢复上一份已验证 Caddy 配置和任务定义；
5. 保留现有 `TargetB-ReverseSsh-Auto` 和 `127.0.0.1:22022`；
6. 保留旧 API `127.0.0.1:8000`；
7. 保留数据库文件和现有 PostgreSQL 日志；
8. PostgreSQL 服务切换失败时，按记录恢复官方 `pg_ctl` 手工启动方式；
9. 不删除诊断日志，不执行 `git reset --hard`，不强推，不覆盖正式目录；
10. 在变更记录中准确写明失败阶段和已恢复边界。

## 15. 验证矩阵

| 范围 | 必须证明的结果 |
|---|---|
| Git | 本地与服务器目标提交一致，两个工作区干净，无凭据进入提交 |
| 单元测试 | 后端完整测试通过；新增部署逻辑先红后绿 |
| Python | `compileall` 通过 |
| 前端类型 | `tsc --noEmit` 通过 |
| 前端规范 | 全前端 ESLint 通过 |
| 前端构建 | Next.js 16.2.9 Webpack 正式构建通过，代理目标为 8010 |
| PostgreSQL | 服务可启动，`pg_isready` 接受连接，数据库和双重只读标志正确 |
| API | `/health`、OpenAPI、registry v2、三个真实查询通过 |
| 前端 | `/workbench` 200，同源 registry v2，失败保留旧结果 |
| 隧道 | `28765` 只监听跳板机回环，断线后可恢复，不影响 `22022` |
| TLS staging | IP 标识和 `shortlived` profile 挑战成功 |
| TLS production | 系统信任、主题为 `8.163.93.151`、剩余有效期监测正常 |
| 认证 | 无认证／错误认证为 401，正确认证可访问，API 无旁路 |
| 端口 | 公网只新增 80／443；5432、8000、8010、8765、22022、28765 均不可公网直达 |
| 日志 | 无 Authorization、Cookie、数据库秘密、完整样本和人工研判正文 |
| 浏览器 | 360、390、768、1024、1280、1440；键盘；原生 200%；reduced-motion；控制台无关键错误 |
| 恢复 | 进程故障恢复通过；服务器重启只在用户单独批准后验证 |
| 回滚 | Caddy、Web 隧道和 PostgreSQL 启动方式均有可执行恢复路径 |

## 16. 完成定义

只有以下条件全部有当前证据时，才能写成“Employ26 v0.3 已成功部署”：

- `https://8.163.93.151/` 从独立外部网络可访问；
- 浏览器不显示证书警告；
- 未认证访问不能进入页面或 API；
- 认证后 Landing、工作台、注册表和三个真实查询正常；
- PostgreSQL、API、前端、Web 隧道和 Caddy 均有持久化运行机制；
- 证书自动续期链路经过 staging 和 production 验证；
- 内部端口没有公网暴露；
- 数据库只读边界保持成立；
- 自动测试、正式构建、浏览器和安全验证通过；
- 恢复与回滚步骤经过与风险相称的实际验证；
- 页面部署文案与真实状态一致；
- 部署记录、版本、提交映射和恢复手册已经更新；
- 用户获得并验证独立的公网登录凭据。

任何一项缺少、间接或过期，都只能写成“部署进行中”或“受保护测试入口”，不能缩小完成定义。
