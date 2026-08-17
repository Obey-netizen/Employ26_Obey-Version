# EXP-001 冻结分析块三格式导出验证记录

> 验证日期：2026-08-17
> 验证范围：本地 FastAPI/前端工程中的冻结分析块下载链路
> 结论：**本记录所列本地自动化、类型、静态检查和生产构建均通过；这不是部署、数据库、性能或生产认证验收。**

## 1. 本次验证边界

EXP-001 验证的是：查询结果先由服务端冻结为分析块，再以受控下载任务导出为 Markdown、CSV 或 PDF。浏览器下载请求不提交表格行；路由按研究 ID、分析块 ID 和格式取得服务端持有的冻结块。

本记录不把以下事项表述为已验证：

- 部署、发布、远程 HTTPS、CDN、对象存储或后台 Worker；
- PostgreSQL/真实数据库查询、迁移、数据量和数据正确性；
- 负载、并发、长任务、网络延迟或性能基准；
- 生产账号、服务端授权、角色隔离、审计或真实下载权限。

当前实现使用进程内 `FrozenQuerySourceStore`、`ResearchAnalysisBlockStore` 和 `ExportJobStore`。因此，**进程重启会丢失冻结来源、分析块、导出任务、产物和下载授权**；本地通过不证明跨进程恢复、持久化或后台任务能力。

## 2. 执行环境

- 仓库：`EmployDashboard-research-workbench-v0.3/obey-version-update`
- 后端解释器：`backend/.venv/Scripts/python.exe`
- 前端构建器：Next.js 16.2.9（Turbopack）
- 前端测试工具：Vitest 3.2.4、Node 内置测试运行器

后端测试有两项非失败告警：FastAPI/Starlette 对 `httpx` 兼容层的弃用告警，以及 Pydantic `TableEntry.schema` 名称遮蔽父类属性的告警。两次测试命令均以退出码 `0` 完成。

## 3. 完整回归与工程检查

以下命令从标明的工作目录实际执行，输出中的计数和退出状态如下。

| 工作目录 | 命令 | 结果 |
| --- | --- | --- |
| `backend` | `& .\\.venv\\Scripts\\python.exe -m unittest discover -s tests` | 退出码 `0`；`Ran 84 tests in 0.995s`；`OK` |
| `frontend` | `npm run test:all` | 退出码 `0`；Vitest：16 个测试文件、44/44 项通过；URL：7/7 项通过；部署文案：2/2 项通过（合计 53 项） |
| `frontend` | `npx tsc --noEmit` | 退出码 `0`；无诊断输出 |
| `frontend` | `npm run lint` | 退出码 `0`；ESLint 无错误或警告输出 |
| `frontend` | `npm run build` | 退出码 `0`；Next.js 编译与 TypeScript 均完成，生成 22 个静态页面 |

`npm run build` 的实际完成信息包括：`Compiled successfully`、`Finished TypeScript` 和 `Generating static pages ... (22/22)`。

## 4. 三格式下载的聚焦验证

执行命令（工作目录：`backend`）：

```powershell
& .\.venv\Scripts\python.exe -m unittest tests.test_export_jobs.ExportJobRouterTests.test_markdown_csv_and_pdf_jobs_download_same_frozen_block
```

结果：退出码 `0`；`Ran 1 test in 0.119s`；`OK`。

该测试的受控流程是：调用一次数据中心查询，读取返回的同一个 `frozen_source_id` 创建一个服务端研究分析块；随后对同一个 `research_id` 和同一个 `block_id` 分别创建 Markdown、CSV 和 PDF 导出任务，并对每个已完成任务申请短期不透明下载 URL。因而三个产物共同来自同一份服务端冻结来源/同一冻结分析块，而不是由三次浏览器请求分别提交行数据。

| 格式 | 已验证 Content-Type | 已验证附件文件名 | 共享冻结内容的额外断言 |
| --- | --- | --- | --- |
| Markdown | `text/markdown; charset=utf-8` | `research-analysis.md` | 内容含研究 ID 与分析块 ID |
| CSV | `text/csv; charset=utf-8` | `research-analysis.csv` | UTF-8 BOM，且含冻结的“深圳市”行 |
| PDF | `application/pdf` | `research-analysis.pdf` | `pypdf` 可解析；含同一研究 ID 与分析块 ID |

聚焦测试还在冻结块的 `query_reference` 中加入内部服务路径和下载令牌哨兵值，随后确认 PDF 不包含这些内部值，也不包含内部 `correlation_id`。这验证了该受控样本不会把这些内部字段写入 PDF 下载内容。

## 5. 解释与后续门槛

本验证证明当前本地代码在受控测试输入下能够从服务端冻结块生成三种下载格式，并通过前后端回归、类型、Lint 和 Next 生产构建。它不替代真实部署验收。

在声称可用于生产或可承受大任务前，至少仍需：

1. 批准并实现冻结来源、分析块、任务、产物与授权的持久化及重启恢复；
2. 在经授权的预发环境完成真实数据库、后台执行、对象存储/下载授权和 HTTPS 检查；
3. 按明确的数据范围、并发、速率和时间窗执行性能与安全采证；
4. 接入并验证生产身份认证、授权边界和审计。
