# OBEY 性能与安全采证准备记录

> 记录日期：2026-08-16  
> 范围：本地静态与单元测试；未连接业务服务器、数据库、缓存或部署目标。

## 已验证的本地安全边界

| 检查项 | 证据 | 结果 |
|---|---|---|
| 公开查询拒绝 SQL 风格排序注入 | `backend/tests/test_query_security.py` | 请求在执行器前以 400/422 拒绝，执行器调用数为 0 |
| 伪造下载令牌拒绝 | `backend/tests/test_query_security.py` | `dl-not-issued` 返回 404 |
| 路径式下载令牌拒绝 | `backend/tests/test_query_security.py` | `../../secret` 与 Windows 路径式令牌返回 404 |
| CSV 下载授权 | `backend/tests/test_export_jobs.py` | 仅完成、未到期的任务可以签发短期不透明令牌；文件名不暴露研究或分析块 ID |
| CSV 产物安全 | `backend/tests/test_export_csv.py`、`backend/tests/test_export_jobs.py` | UTF-8 BOM、RFC 4180 写入和 `= + - @` 公式转义已覆盖 |

## 新增只读采证器

新增 [Invoke-ObeyLoadEvidence.ps1](../../deploy/windows/tests/Invoke-ObeyLoadEvidence.ps1) 及其契约测试 [ObeyLoadEvidence.Tests.ps1](../../deploy/windows/tests/ObeyLoadEvidence.Tests.ps1)。

该脚本的安全契约如下：

- 没有默认网络目标；普通执行必须显式提供 `-Target`。
- 目标必须为 HTTPS，且必须精确出现在调用者提供的 `-ApprovedTarget` 允许列表中。
- 仅发送 `GET` 请求；不包含 POST、PUT、PATCH 或 DELETE。
- 不包含部署、服务重启、计划任务或远程写入操作。
- 仅在明确通过目标校验后，向调用者指定的本地证据目录写入 JSON；响应中的授权、Cookie、令牌、密钥和 Secret 类请求头会被脱敏。
- `-PlanOnly` 不要求目标、不发起网络请求、不写证据文件，可用于静态审核。

当前已执行 `-PlanOnly`、无目标拒绝、HTTP 拒绝、未列入允许列表的 HTTPS 目标拒绝，以及无写 HTTP 方法/部署操作扫描；这些契约测试均通过。

## 尚未采集的真实运行证据

本记录不包含以下事实，不能作为其完成证明：

- 真实数据库序列化、缓存命中/等待、并发合并或容量数据；
- 真实 API、Web、导出端点的耗时、行数、失败率或压力容量；
- 远程 TLS、认证、部署、进程、监听端口和数据版本事实；
- XLSX/PDF/Word/ZIP 的生成、解析和实际打开验证。

采集真实数据需要项目负责人提供一个明确批准的只读 HTTPS 测试或预发地址，并在执行时同时传入相同地址的 `-ApprovedTarget`。该授权不会被本地脚本或本记录推断。

## 当前 Windows 部署测试环境限制

本地运行 `deploy/windows/tests/Invoke-All.ps1` 时，新采证器及其安全测试通过；但既有 `ScriptContract.Tests.ps1` 中若干历史计划测试依赖当前机器存在 `D:` 生产目录。因此在本开发环境中出现 `D:` 盘符缺失失败。这不表示生产脚本或采证器已在目标环境失败，也不能替代目标主机上的只读复核。
