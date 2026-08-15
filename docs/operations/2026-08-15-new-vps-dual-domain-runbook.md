# Employ26 v0.3 新 VPS 双域名运维手册

## 入口与保护

- `https://华南师范大学.monster/`
- `https://华南原神大学.monster/`
- Basic Auth 用户名：`employ26`
- 密码交付文件：`C:\Users\Administrator\AppData\Local\Employ26\credentials\public-basic-auth.txt`

应用本身尚未启用身份认证。不要移除 Caddy Basic Auth，也不要把 8010、8765 或 28765 改为公网监听。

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

## Basic Auth 轮换

1. 用密码学安全随机数生成至少 24 字符的新密码。
2. 不把明文放入命令行、Git、任务参数或服务器配置。
3. 通过 `caddy hash-password` 生成 bcrypt 哈希。
4. 只把哈希写入 `/etc/caddy/Caddyfile`。
5. 执行 `caddy validate`，再 reload。
6. 验证两个域名未认证 401、已认证 200 后，更新本机受限交付文件。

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
