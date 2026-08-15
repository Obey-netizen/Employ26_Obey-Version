# Employ26 v0.3 新 VPS 双域名运维手册

## 公开入口

- `https://华南师范大学.monster/`
- `https://华南原神大学.monster/`
- 当前无需账户名或密码，任何互联网用户均可访问公开页面和只读 API。
- 应用内身份认证仍未启用。

不要把 8010、8765 或 28765 改为公网监听。`X-Robots-Tag` 不能代替访问控制；如需恢复保护，应按本手册的回滚步骤明确恢复旧配置。

## 本机状态

```powershell
Get-ScheduledTask -TaskName 'Employ26-v0.3-*' |
  Select-Object TaskName, State

Get-Content 'C:\ProgramData\Employ26\Runtime\state\health.json'

Get-NetTCPConnection -State Listen |
  Where-Object LocalPort -in 5432,8010,8765
```

日志目录：`C:\ProgramData\Employ26\Runtime\logs`。PID 目录：`C:\ProgramData\Employ26\Runtime\pids`。任务回滚 XML：`C:\ProgramData\Employ26\Runtime\rollback\tasks`。

## 启停单一组件

只操作对应项目任务，不要停止 PostgreSQL、旧管理隧道或其他 Employ26 任务。

```powershell
Start-ScheduledTask -TaskName 'Employ26-v0.3-API'
Start-ScheduledTask -TaskName 'Employ26-v0.3-Web'
Start-ScheduledTask -TaskName 'Employ26-v0.3-WebTunnel'
Start-ScheduledTask -TaskName 'Employ26-v0.3-Health'

Stop-ScheduledTask -TaskName 'Employ26-v0.3-WebTunnel'
Stop-ScheduledTask -TaskName 'Employ26-v0.3-Web'
Stop-ScheduledTask -TaskName 'Employ26-v0.3-API'
```

建议恢复顺序：API → Web → WebTunnel → Health。每一步先确认健康，再继续下一步。

## 任务重装与回滚

先只生成计划：

```powershell
Set-Location 'D:\PythonProjects\EmployDashboard-research-workbench-v0.3'
.\deploy\windows\Install-V03Tasks.ps1 -PlanOnly
```

确认只包含四个 `Employ26-v0.3-*` 任务且所有 `safeToApply=true` 后，才能执行：

```powershell
.\deploy\windows\Install-V03Tasks.ps1
```

旧任务 XML 已按时间戳保存。需要回滚时先停止对应新任务，再用 `Register-ScheduledTask -Xml` 导入明确选中的备份文件；不要批量导入或删除其他任务。

## VPS 管理

管理连接：

```powershell
ssh -p 23421 `
  -i 'C:\ProgramData\Employ26\SSH\admin_ed25519' `
  -o BatchMode=yes `
  -o StrictHostKeyChecking=yes `
  -o UserKnownHostsFile='C:\ProgramData\Employ26\SSH\known_hosts' `
  root@207.56.8.8
```

Caddy 状态与日志：

```bash
systemctl status caddy --no-pager -l
journalctl -u caddy -n 100 --no-pager
caddy validate --config /etc/caddy/Caddyfile
ss -lntp | grep -E ':(80|443|28765) '
```

`28765` 必须只显示为 `127.0.0.1:28765`。Caddy 配置替换前必须备份 `/etc/caddy/Caddyfile`，验证通过后使用 `systemctl reload caddy`；验证失败不得 reload。

## 证书续期

Caddy 自动申请和续期证书。日常只需确认：

```bash
systemctl is-active caddy
journalctl -u caddy --since '24 hours ago' --no-pager
```

不要手工复制证书或把 `/var/lib/caddy` 纳入 Git。

## 恢复旧 Basic Auth（仅快速回滚）

当前认证已停用。旧凭据文件仅作为回滚材料保留：

`C:\Users\Administrator\AppData\Local\Employ26\credentials\public-basic-auth.txt`

不要读取、输出、提交或删除该文件。需要恢复旧认证时：

1. 选择并检查 `/etc/caddy/Caddyfile.before-public-no-auth-20260815T043459Z.bak`。
2. 执行 `caddy validate --config <备份路径>`，确认通过且包含 `basic_auth`。
3. 备份当前公开配置，再把已验证旧配置安装为 `/etc/caddy/Caddyfile`。
4. 执行 `systemctl reload caddy`，不要重启主机。
5. 验证未认证请求为 401，使用保留凭据后为 200。
6. 同步把网页部署模式和状态文案恢复为准确的受保护状态，不能只恢复 Caddy 而保留“无需账户名和密码”提示。

## SSH 密钥轮换

管理密钥和隧道密钥必须分别轮换。新公钥安装并验证成功前，不得删除旧公钥。隧道公钥必须继续保留：

```text
restrict,port-forwarding,permitlisten="127.0.0.1:28765"
```

不要禁用 root 密码登录，除非用户另行明确授权并且已有独立恢复通道。

## 临时单主机路由

当前部署访问依赖 ActiveStore 临时路由：目标仅为 `207.56.8.8/32`，接口 8，下一跳 `222.200.135.129`。该路由重启后消失。

检查：

```powershell
Get-NetRoute -DestinationPrefix '207.56.8.8/32'
```

仅在确认不再需要从本机管理服务器后，才删除这一条精确路由；不要修改 Meta Tunnel 的默认路由。

## 故障定位顺序

1. 检查 `health.json`。
2. 检查 8010 与 8765 是否只在本机回环监听。
3. 检查三个长运行计划任务是否为 Running。
4. 在 VPS 检查 `127.0.0.1:28765` 和 `curl http://127.0.0.1:28765/workbench`。
5. 检查 Caddy active、80/443 和证书日志。
6. 只恢复失败组件；不要通过重启 PostgreSQL、整机或其他隧道来掩盖问题。
