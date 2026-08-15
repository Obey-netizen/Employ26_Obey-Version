# OBEY-000 基线审计（本地静态、只读）

> 时间：2026-08-15T22:24:11+08:00
> 工作树：`feat/obey-version-update`，审计开始 HEAD：`09e31cb2ba4d5a1a443ec9580529763cbbc9aa6a`
> 环境：Windows / PowerShell / Python 3.13；本文件不包含凭据、连接字符串、完整日志、完整招聘明细或外部系统信息。

## 目的与不可越过的边界

本次是 OBEY Version Update 的业务代码前置门。它不修改数据库、配置、缓存、部署、进程或外部系统；也不执行连接、迁移、DDL、DML、物化视图刷新、启动、停止或部署。招聘信息记录始终只表示数据记录，不能改称真实职位空缺、招聘人数或就业人数。

## 本次执行的脱敏命令与结果摘要

| 类别 | 命令/范围（摘要） | 结果 |
|---|---|---|
| 工作树 | `git branch --show-current`、`git rev-parse HEAD`、`git status --short` | 分支为 `feat/obey-version-update`；开始 HEAD 如上；任务进行时仅出现本任务测试和协调方预置的未跟踪计划文件 |
| 源码盘点 | `rg --files` 与 `rg -n`，范围为 `backend/`、`frontend/`、`deploy/`、`docs/verification/` | 找到八个 legacy router、研究注册表、明细/报告导出、缓存、连接池、启动脚本及既有验证记录 |
| 静态运行约束 | 读取 `backend/db_config.py`、`backend/db.py`、`backend/config.py`、`backend/cache.py`、`backend/app.py` | 代码指定只读数据库会话、只读 SQL 入口、池上限和进程内缓存；未触发数据库连接 |
| 历史真实证据 | 阅读 `2026-08-11_PHASE-05-SERVER-REAL-DATA.md` | 只引用已脱敏的 12 组合核对、有限样本与限制；未重新联系服务器或数据库 |
| 初始矩阵测试 | `python -m unittest deploy.windows.tests.test_obey_capability_matrix -v` | RED：2 个预期断言失败，均为 `matrix does not exist`；无误报通过 |
| 最终矩阵测试 | `python -m unittest deploy.windows.tests.test_obey_capability_matrix -v` | GREEN：2／2 通过 |
| 后端回归 | 从 `backend/` 运行 `python -m unittest discover -s tests -v` | 15／15 通过；测试使用 `backend/` 作为模块导入根 |
| 差异健康 | `git diff --check` | 通过；未发现空白错误 |

## 可复用的历史证据与本次限制

`2026-08-11_PHASE-05-SERVER-REAL-DATA.md` 是本次唯一采用的历史真实来源核对：12 个固定聚合的 API 合计等于来源物化视图合计，月份、平台、城市和职业各有 3 条有限样本证据。该文件同样明确城市只有 Top N、没有质量层实际筛选、没有刷新版本。它没有提供全部 OBEY 控制所需的字段空值数、精确最小/最大可用日期、完整 21 城证明、五种导出生成/打开验证、真实运行进程数或数据发布信号；因此这些项目都未被标为 `implement`。

从仓库根目录直接运行 `python -m unittest discover -s backend/tests -v` 会在收集前因 `ModuleNotFoundError` 失败：现有测试以 `backend/` 作为模块导入根，并使用顶层导入（例如 `from city_mapping import ...`）。本任务没有修改业务代码、包布局或测试配置；最终回归按既有导入上下文从 `backend/` 运行。这个命令上下文限制不影响上述 15 个测试的执行结果，但后续自动化应显式设置工作目录或 `PYTHONPATH`。

## 基线结论

- 允许后续只等价承接能力矩阵中明确列为 `implement` 的固定注册表组合；它们仍然是只读聚合，不是授权新的业务能力。
- 旧板块路由、旧 CSV/PDF 代码、脚本常量或文档叙述本身不构成 OBEY 上线证据。
- Redis、索引、物化视图、DDL、数据发布、连接池变更、真实进程管理和部署均为 `requires-separate-authorization`。
- 完整 21 市地图、任意筛选/排序、全量明细、500 行 CSV、Word/Excel/ZIP 和来源一致的真实导出都必须继续隐藏，直至具备独立授权和真实证据。

## 复核入口

- 正式控制行与逐项决定：[2026-08-15-obey-capability-matrix.md](2026-08-15-obey-capability-matrix.md)
- 历史只读来源核对：[2026-08-11_PHASE-05-SERVER-REAL-DATA.md](2026-08-11_PHASE-05-SERVER-REAL-DATA.md)
- 需求的前置核查门槛：[需求文档_Obey_Version_Update.md](../superpowers/specs/需求文档_Obey_Version_Update.md)
