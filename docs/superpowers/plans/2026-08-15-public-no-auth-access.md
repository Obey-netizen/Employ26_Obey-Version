# Employ26 v0.3 双域名公开免认证访问实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 移除两个正式域名的 Caddy Basic Auth，使全部现有路由无需账户名或密码即可访问，同时保留 HTTPS、安全响应头、回环隧道、只读数据库边界和快速回滚材料。

**Architecture:** 只修改公网入口 Caddy 配置，不改变 Next.js、FastAPI、PostgreSQL 或 SSH 隧道拓扑。无认证模板经红绿测试、远端候选渲染和 `caddy validate` 后，以时间戳备份当前配置并热重载；旧凭据文件和旧 Caddyfile 仅作为停用回滚材料保留。

**Tech Stack:** PowerShell 5.1、Python 3/AsyncSSH、Bash、Ubuntu 24.04 systemd、Caddy 2.11.4、OpenSSH、curl、Git。

## Global Constraints

- 权威规范：`docs/superpowers/specs/2026-08-15-public-no-auth-access-design.md`（DEPLOY-003）。
- 当前分支：`feat/research-workbench-v1`；不 push、不 merge、不 force-push、不 reset。
- 不修改或删除五个既有未跟踪诊断文件。
- 不删除 `C:\Users\Administrator\AppData\Local\Employ26\credentials\public-basic-auth.txt`；不读取或输出其中密码。
- 不修改数据库，不执行 DDL、DML、迁移、刷新或数据库配置变更。
- 不重启 Windows 或 VPS，不修改 SSH 密码登录策略。
- 保留 Caddy HTTPS、安全响应头和 `127.0.0.1:2019` 管理端点。
- 保留 8010、8765、28765 回环监听；公网仅允许 80、443、23421。
- 部署模式必须为 `public-no-auth`；界面不得声称 Caddy 外层认证仍已启用。
- 每个配置行为变化使用红灯→绿灯 TDD，并形成聚焦中文 Conventional Commit。

---

### Task 1: 以 TDD 校准公开部署模式和界面状态

**Files:**
- Modify: `deploy/windows/tests/Config.Tests.ps1`
- Modify: `deploy/windows/tests/ScriptContract.Tests.ps1`
- Modify: `deploy/windows/config/deployment.example.json`
- Modify: `deploy/windows/modules/Employ26.Deployment/Employ26.Deployment.psm1`
- Modify: `deploy/windows/internal/Start-V03Web.ps1`
- Modify: `frontend/lib/deployment-copy.test.mjs`
- Modify: `frontend/lib/deployment-copy.mjs`

**Interfaces:**
- Consumes: `deploymentMode` 配置和 `NEXT_PUBLIC_EMPLOY26_DEPLOYMENT_MODE`。
- Produces: 唯一模式 `public-no-auth` 及不声称存在外层认证的中文状态文案。

- [ ] **Step 1: 写配置和前端文案红灯测试**

配置契约期望 `deploymentMode=public-no-auth`，Web 启动计划期望同一值。前端测试新增：

```javascript
test("public no-auth mode states unrestricted public access", () => {
  const copy = getDeploymentCopy("public-no-auth");
  assert.equal(copy.bannerTitle, "公网公开试运行 · 无需账户名和密码");
  assert.match(copy.bannerDetail, /任何互联网用户/);
  assert.match(copy.authTitle, /应用内身份认证未启用/);
  assert.doesNotMatch(JSON.stringify(copy), /外层认证已启用|公网受保护/);
});
```

- [ ] **Step 2: 运行测试并确认红灯**

```powershell
.\deploy\windows\tests\Invoke-All.ps1
Set-Location frontend
npm run test:deployment
```

预期：失败，因为当前模式仍为 `protected-public-ip` 且文案声称外层认证已启用。

- [ ] **Step 3: 实现最小公开模式和准确文案**

把配置、校验器和 `Start-V03Web.ps1` 的模式改为 `public-no-auth`。在 `deployment-copy.mjs` 增加同名模式，标题为“公网公开试运行 · 无需账户名和密码”，详情明确任何互联网用户均可访问当前公开页面和只读 API，应用内身份认证未启用。

- [ ] **Step 4: 运行测试、静态检查和生产构建**

```powershell
.\deploy\windows\tests\Invoke-All.ps1
Set-Location frontend
npm run test:deployment
node node_modules\typescript\bin\tsc --noEmit
npm run lint
$env:NEXT_PUBLIC_EMPLOY26_DEPLOYMENT_MODE='public-no-auth'
$env:DASHBOARD_API_ORIGIN='http://127.0.0.1:8010'
npm run build -- --webpack
Remove-Item Env:NEXT_PUBLIC_EMPLOY26_DEPLOYMENT_MODE,Env:DASHBOARD_API_ORIGIN
```

预期：所有检查退出 0，Webpack 生产构建成功。

- [ ] **Step 5: 提交部署模式变更**

```powershell
git add deploy/windows frontend/lib
git diff --cached --check
git commit -m "feat(OPS-003): 标明公网免认证访问状态"
```

---

### Task 2: 以 TDD 修改无认证 Caddy 资产

**Files:**
- Modify: `deploy/windows/tests/test_linux_assets.py`
- Modify: `deploy/linux/Caddyfile.template`
- Modify: `deploy/linux/bootstrap-vps.sh`

**Interfaces:**
- Consumes: `bootstrap-vps.sh --render-caddy`。
- Produces: 无参数、无秘密的完整 Caddyfile；结果不含 `basic_auth`、bcrypt 哈希或认证占位符。

- [ ] **Step 1: 修改测试，定义无认证行为**

删除哈希 fixture 和带哈希的渲染调用，改为：

```python
render_result = await conn.run(
    f"cd {remote_root} && ./bootstrap-vps.sh --render-caddy",
    check=True,
    timeout=20,
)
rendered = render_result.stdout
assert "basic_auth" not in rendered
assert "__EMPLOY26_BASIC_AUTH_HASH__" not in rendered
assert "$2a$" not in rendered
assert "admin 127.0.0.1:2019" in rendered
assert "reverse_proxy 127.0.0.1:28765" in rendered
```

保留双域名、四项安全响应头和公网隧道地址否定断言。

- [ ] **Step 2: 运行测试并确认红灯**

```powershell
D:\Conda\python.exe deploy\windows\tests\test_linux_assets.py
```

预期：失败，因为 bootstrap 仍要求 bcrypt 参数或结果仍包含 `basic_auth`。

- [ ] **Step 3: 实现最小无认证模板与渲染接口**

从 `Caddyfile.template` 删除 `basic_auth` 块。把渲染函数改为：

```bash
render_caddy() {
    [[ -f "${TEMPLATE_PATH}" ]] || {
        printf 'Missing Caddy template: %s\n' "${TEMPLATE_PATH}" >&2
        exit 2
    }
    cat "${TEMPLATE_PATH}"
}
```

`--render-caddy` 分支调用无参数 `render_caddy`，usage 不再显示 `BCRYPT_HASH`。

- [ ] **Step 4: 运行聚焦和全量部署测试**

```powershell
D:\Conda\python.exe deploy\windows\tests\test_linux_assets.py
.\deploy\windows\tests\Invoke-All.ps1
```

预期：Linux 资产测试通过，部署配置 15 项和脚本/任务 7 项全部通过。

- [ ] **Step 5: 提交资产变更**

```powershell
git add deploy/linux/Caddyfile.template deploy/linux/bootstrap-vps.sh deploy/windows/tests/test_linux_assets.py
git diff --cached --check
git commit -m "feat(SEC-003): 暂停双域名入口用户验证"
```

---

### Task 3: 安全热重载 VPS 无认证配置

**Files/state:**
- Upload: 两个 Linux 资产到 VPS 唯一临时目录。
- Backup: `/etc/caddy/Caddyfile.before-public-no-auth-<UTC>.bak`。
- Modify: `/etc/caddy/Caddyfile` 和 `/usr/local/lib/employ26-deploy` 中对应资产。

**Interfaces:**
- Consumes: Task 2 无参数 `--render-caddy` 和 Task 1 的 `public-no-auth` 生产构建。
- Produces: Caddy active，两个域名无凭据访问三个固定路径均为 200。

- [ ] **Step 1: 记录变更前状态和 401 基线**

远端读取 `systemctl is-active caddy`、`caddy validate`、当前 `basic_auth` 数量和 80/443/28765 监听器。从 Windows 使用 `curl --resolve <domain>:443:207.56.8.8` 确认两个域名 `/` 无凭据均为 401，不读取凭据文件。

- [ ] **Step 2: 上传并验证候选资产**

使用 AsyncSSH SFTP 上传到 `/tmp/employ26-public-no-auth-<uuid>/`，执行：

```bash
bash -n /tmp/employ26-public-no-auth-<uuid>/bootstrap-vps.sh
chmod 0700 /tmp/employ26-public-no-auth-<uuid>/bootstrap-vps.sh
candidate=$(mktemp /etc/caddy/Caddyfile.public-no-auth.XXXXXX)
/tmp/employ26-public-no-auth-<uuid>/bootstrap-vps.sh --render-caddy > "$candidate"
caddy fmt --overwrite "$candidate"
caddy validate --config "$candidate"
! grep -q 'basic_auth' "$candidate"
! grep -Eq '\$2[aby]\$' "$candidate"
```

任何命令失败均删除候选文件和本次临时目录，不修改当前配置。

- [ ] **Step 3: 备份、安装并热重载**

```bash
backup="/etc/caddy/Caddyfile.before-public-no-auth-$(date -u +%Y%m%dT%H%M%SZ).bak"
cp -a /etc/caddy/Caddyfile "$backup"
install -o root -g root -m 0644 "$candidate" /etc/caddy/Caddyfile
install -o root -g root -m 0644 Caddyfile.template /usr/local/lib/employ26-deploy/Caddyfile.template
install -o root -g root -m 0700 bootstrap-vps.sh /usr/local/lib/employ26-deploy/bootstrap-vps.sh
systemctl reload caddy
systemctl is-active --quiet caddy
```

reload 失败时立即恢复 `$backup`，执行 `caddy validate` 和 `systemctl reload caddy`。

- [ ] **Step 4: 清理临时文件**

仅删除本次 UUID 临时目录与候选文件；保留 `$backup` 和本机凭据文件。

- [ ] **Step 5: 只重启本项目 Web 任务**

执行 `Stop-ScheduledTask -TaskName 'Employ26-v0.3-Web'`，确认 8765 旧监听退出，再执行 `Start-ScheduledTask`。等待 8765 回环监听和 `/workbench` 200；不得停止 API、WebTunnel 或 PostgreSQL。

---

### Task 4: 验证公开访问和剩余安全边界

**Files/state:**
- Read: 本机计划任务、健康文件、监听器和临时单主机路由。
- Read: VPS Caddy、隧道监听器、证书、备份和日志。

**Interfaces:**
- Consumes: Task 3 在线配置。
- Produces: DEPLOY-003 无凭据 200 矩阵和回滚可用性证据。

- [ ] **Step 1: 验证六个无凭据 HTTPS 请求**

对两个 Punycode 域名分别请求 `/`、`/workbench`、`/api/research/registry`，不传 Authorization、Cookie、用户名或密码。期望全部 200；页面包含 HTML，注册表包含 `research-registry-2026-08-11-v2`。

同时确认 HTML 包含“无需账户名和密码”或等价的 `public-no-auth` 当前状态，不包含“Caddy 外层认证已启用”或“公网受保护试运行”。

- [ ] **Step 2: 验证 HTTP、TLS 和响应头**

期望 HTTP 为 308 并跳转同域 HTTPS；TLS 系统信任校验成功；每个 HTTPS 响应继续包含 `nosniff`、`DENY`、`no-referrer`、`noindex, nofollow, noarchive`。

- [ ] **Step 3: 验证本机与数据库只读边界**

确认 API、Web、WebTunnel 为 Running，Health 最近结果为 0，`health.json.healthy=true`；8010 和 8765 只监听 127.0.0.1。使用应用同一 `db.fetch_rows()` 连接方式执行唯一一条状态 SELECT，期望 `Employ26/on/on`。

- [ ] **Step 4: 验证 VPS 和公网端口隔离**

确认 Caddy active；80/443 由 Caddy 监听；28765 只为 `127.0.0.1` sshd 监听。Windows 外部探测期望 80、443、23421 可达，28765、8010、8765 不可达。

- [ ] **Step 5: 验证停用凭据和回滚材料**

只检查凭据文件存在和 ACL，不读取内容。确认服务器存在本次 `.before-public-no-auth-*.bak`，备份 `caddy validate` 通过且仍含 `basic_auth`；当前配置不含认证指令和 bcrypt 哈希。

---

### Task 5: 更新部署事实和运维交接

**Files:**
- Modify: `docs/verification/2026-08-15_NEW-VPS-DUAL-DOMAIN-DEPLOYMENT.md`
- Modify: `docs/operations/2026-08-15-new-vps-dual-domain-runbook.md`

**Interfaces:**
- Consumes: Task 4 实测结果。
- Produces: 当前无认证状态、停用回滚凭据和恢复步骤的权威记录。

- [ ] **Step 1: 更新验证记录**

新增 DEPLOY-003 章节，记录批准时间、配置备份、无凭据 6/6 请求、HTTPS/响应头/监听器/数据库只读结果。明确 DEPLOY-002 的 401/Basic Auth 结论已被取代，历史记录保留但不再描述当前状态。

- [ ] **Step 2: 更新运维手册**

把入口说明改为无需账户名和密码。把凭据文件标记为“停用的回滚材料”，保留 ACL 与回滚步骤；删除日常 Basic Auth 登录和轮换描述，新增恢复旧认证配置的验证顺序。

- [ ] **Step 3: 运行最终质量门**

```powershell
git diff --check
.\deploy\windows\tests\Invoke-All.ps1
D:\Conda\python.exe deploy\windows\tests\test_linux_assets.py
git status --short --branch
```

同时重新运行 Task 4 的实时无凭据 200 验证。预期只保留五个既有未跟踪诊断文件。

- [ ] **Step 4: 提交文档**

```powershell
git add docs/verification/2026-08-15_NEW-VPS-DUAL-DOMAIN-DEPLOYMENT.md docs/operations/2026-08-15-new-vps-dual-domain-runbook.md
git diff --cached --check
git commit -m "docs(DEPLOY-003): 记录双域名公开免认证访问"
```

- [ ] **Step 5: 最终状态核查**

确认最新 HEAD、Caddy active、健康文件 healthy、两个域名六个无凭据请求全部 200、当前 Caddyfile 无 `basic_auth`，并确认没有执行重启、数据库写入、SSH 策略修改、Git push 或 merge。
