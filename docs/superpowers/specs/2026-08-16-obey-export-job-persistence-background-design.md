# Obey 导出任务持久化与后台执行设计（待授权实施）

## 1. 决策状态

本文是可审查、可授权的实施设计，**不是已启用的基础设施变更**。当前实现仍为进程内任务状态与小型冻结块的同步生成，只用于本机开发与自动化验证。不得据此在任何环境创建数据库、消息队列、对象存储、定时器、服务账号或网络连接。

要进入持久化/后台执行实施，产品与运维负责人需明确授权以下三项：

1. 持久化数据库及迁移窗口；
2. 队列/Worker 的部署方式与最小运行权限；
3. 私有工件存储位置、保留期和删除策略。

## 2. 目标与边界

目标是让 CSV、XLSX、PDF、DOCX、ZIP 导出任务可跨 API 重启恢复、可异步处理、可审计、可取消，并且始终只从服务端冻结分析块生成。

边界如下：

- 客户端只提交 `research_id`、`block_id`、`format` 与可选幂等键，不能提交行数据、SQL、模板路径或文件名；
- 工件为私有对象，不以公开 URL、桶目录或可预测 ID 直接暴露；
- 下载仍由已认证的应用端点签发 15 分钟、一次性或可撤销的短期令牌；
- 任务过期、取消、失败和重试必须保留不可抵赖的状态变更记录；
- 不在本设计阶段改变现有数据中心查询、研究块或公开部署行为。

## 3. 目标架构

```mermaid
flowchart LR
  UI["研究工作区"] --> API["FastAPI: 创建/查询/取消/下载授权"]
  API --> DB[("PostgreSQL: jobs, artifacts, events")]
  API --> Q["受控队列"]
  Q --> W["隔离 Worker"]
  W --> DB
  W --> S[("私有对象存储")]
  API --> S
  API --> A["审计与指标"]
```

API 在同一事务内验证冻结块、插入 `export_jobs`、插入 `created` 事件，并以 outbox 记录投递事件；独立 relay 将 outbox 投递到队列。Worker 仅消费数据库已存在的任务 ID，再次加载该任务关联的冻结块并生成工件。这样 API 崩溃或队列短暂不可用不会产生“已显示成功但任务遗失”的窗口。

## 4. 数据模型与状态机

| 表 | 核心字段 | 约束 |
| --- | --- | --- |
| `export_jobs` | `id`、`research_id`、`block_id`、`format`、`stage`、`attempt`、`idempotency_key`、`created_at`、`expires_at` | `(actor_id,idempotency_key)` 唯一；`format` 枚举白名单；任务 ID 使用不可预测 UUID/ULID |
| `export_artifacts` | `job_id`、`object_key`、`sha256`、`size_bytes`、`media_type`、`filename`、`created_at` | `job_id` 唯一；对象键不含用户提供内容；完成前不可下载 |
| `export_job_events` | `id`、`job_id`、`from_stage`、`to_stage`、`actor_type`、`reason_code`、`occurred_at` | append-only；禁止更新/删除业务事件 |
| `outbox_events` | `id`、`aggregate_id`、`type`、`payload`、`published_at` | 与创建任务同事务；relay 可幂等重投 |
| `download_authorizations` | `token_hash`、`job_id`、`actor_id`、`expires_at`、`used_at`、`revoked_at` | 只保存令牌哈希；授权严格绑定用户和任务 |

允许的状态转换：`queued → generating → completed|failed|cancelled`；`queued → cancelled`；`completed → expired`；`failed|expired → queued`（创建新任务，携带 `parent_job_id`）。Worker 只能用条件更新领取 `queued` 任务；取消请求在生成中写入 `cancel_requested_at`，Worker 在每个工件阶段检查并在清理临时文件后转为 `cancelled`。

## 5. 执行、幂等与恢复

1. API 以冻结块的当前修订和选定格式计算 `input_hash`，相同 actor 与幂等键返回同一未过期任务。
2. Worker 领取时设置租约 `lease_until`；崩溃后的租约由调度器回收并增加 `attempt`。
3. 每次生成写入隔离临时目录，进行格式解析和 SHA-256 校验后再原子上传到私有对象键；不将错误堆栈、行数据或本地路径写入客户端错误消息。
4. 完成后仅落盘对象键、摘要、大小、媒体类型、受控文件名；下载端点验证 actor、任务状态、过期时间和短期授权后流式返回。
5. 清理任务每天执行：撤销过期授权、删除超期对象、把完成任务标为 `expired`，并保留最小审计元数据。

## 6. 安全与性能控制

- 数据库和对象存储均使用专用最小权限身份；Worker 无公网入站端口；凭据由受管密钥系统注入。
- 仅允许五种格式与服务器定义的文件名/MIME；拒绝路径分隔符、宏、外链、浏览器行数据和未知字段。
- 对 PDF/DOCX/XLSX/ZIP 运行解析与内容约束；ZIP 使用扁平白名单清单，限制条目数、压缩后总大小和压缩比，防止 zip bomb。
- 为每个 actor、研究和格式设置并发/速率/大小上限；Worker 设置 CPU、内存、运行时间与临时磁盘配额。
- 指标包括排队时长、生成耗时、失败码、下载授权失败、工件大小、重试次数和清理延迟；日志以任务 ID/关联 ID 为主，不写出冻结数据。

## 7. 分阶段授权与验收

| 阶段 | 需明确授权 | 完成证据 |
| --- | --- | --- |
| A：迁移演练 | 数据库实例与只读/回滚窗口 | 迁移 up/down、约束、并发领取与 outbox 单元/集成测试 |
| B：Worker 演练 | 队列、Worker 运行身份、对象存储测试桶 | 幂等、崩溃恢复、取消、过期清理、五格式解析测试 |
| C：预发采证 | 只读 HTTPS 目标、测试账号/范围、允许的压测阈值 | TLS/安全头/越权/注入检查、负载指标、审计链和端到端下载记录 |
| D：生产变更 | 变更单、回滚方案、窗口与负责人 | 预发通过、备份、监控告警、发布后复核 |

## 8. 本次需要的授权答复

请按以下模板明确答复，任一项缺失即保持本设计未实施：

```text
持久化存储：批准 / 不批准；目标（PostgreSQL/其他）：
后台队列与 Worker：批准 / 不批准；技术与部署位置：
私有对象存储：批准 / 不批准；位置、保留期、删除策略：
预发 HTTPS 采证：批准 / 不批准；只读目标 URL、允许请求速率、测试时间窗：
```

Git 提交、合并、推送和部署不包含在上述授权中，仍须另行明确要求。
