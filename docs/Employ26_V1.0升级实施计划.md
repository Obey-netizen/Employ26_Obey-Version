# Employ26 V1.0 升级实施计划

> 文档性质：升级前只读审计与实施计划。  
> 审计日期：2026-08-16。  
> 审计范围：`frontend/`、`backend/`、`scripts/`、数据库连接与已存档服务器只读核验证据。  
> 本轮边界：未修改生产代码、未修改数据库、未执行 DDL/DML、未刷新物化视图、未部署、未提交 Git。

## 0. 执行摘要

Employ26 当前并非简单的静态数据展示站：代码已经形成 **Next.js 前端 + FastAPI 查询服务 + PostgreSQL `Employ26` 分析副本 + `mv_dash_*` 聚合视图** 的分层结构，并有研究对象、分析块、缓存、导出任务的初步实现。

但需求文档所定义的“统一数据中心 + 六个可筛选专题仪表盘 + 完整 21 市地图 + 服务端研究库 + 五种真实导出 + 数据版本缓存失效”尚未完整闭环。最大缺口不是图表组件，而是**已核验的数据能力与产品控件之间的差距**：当前公开查询注册表仅有 12 个固定组合，所有公开能力暂不接受时间范围或筛选参数；城市数据仅 Top N，无法支撑完整广东 21 市分级设色地图；来源视图没有可实际筛选的 NLP 四质量层，也没有物化视图刷新版本。

建议按“数据事实先行、一个仪表盘模板先跑通、再横向扩展、最后导出与性能校准”的顺序实施。不得在数据库能力未证明前把筛选、地图、趋势或导出字段放到正式可用界面。

### 审计结论分级

|等级|含义|本轮结论|
|-|-|-|
|已核验|代码与 2026-08-11 服务器只读验证均有证据|12 个注册聚合、只读连接、基础研究查询与有限样本回溯|
|代码存在，需回归|当前工作区有相关实现或未提交用户修改，本轮不改动也不执行回归|分析块、导出任务、XLSX/PDF/DOCX/ZIP 相关模块|
|缺失或未具备数据前提|需求需要但当前公开能力不能真实支持|完整 21 市地图、所有仪表盘真实筛选、质量层筛选、正式数据版本、生产级研究与导出持久化|

### 本轮审计限制

- 工作区在审计开始时已经存在大量用户未提交的代码和文档修改；本计划不覆盖、不评价其正确性，也未执行提交。
- 本机存在 `backend/database.yaml`，但本机 Python 缺少 `SQLAlchemy` 和 `psycopg`；为遵守不安装依赖、不改变环境的边界，本轮**没有新建数据库连接**。
- 数据库能力结论以仓库的固定 SQL/注册表和 `VERIFY-DATA-005`（2026-08-11）服务器只读验证为依据；实施前必须按阶段 0 重新确认数据版本、物化视图结构和数据完整性。

---

## 1. 第一阶段：现有代码结构分析

### 1.1 当前技术架构图

```mermaid
flowchart TB
    U["项目核心负责人 / 维护员"] --> W["Next.js 16 · React 19 前端"]
    W --> S["SWR 2 缓存与请求状态"]
    W --> C["Recharts 专题图表 / 数据表"]
    W --> P["Next.js /api 反向代理"]
    W --> R["Next.js research-api 路由\n研究对象读写代理"]
    P --> A["FastAPI 应用\nbackend/app.py"]
    A --> Q["路由层 routers/*.py"]
    Q --> SV["Service 层 service_*.py"]
    SV --> QR["查询注册表\nresearch_registry.py / query_registry.py"]
    QR --> SQL["固定、参数绑定的 SELECT/WITH SQL\nqueries/*.py"]
    SQL --> DB["PostgreSQL Employ26 分析副本"]
    DB --> MV["public.mv_dash_* 物化视图\n与受限明细来源"]
    A --> M["进程内 TTLCache\n数据版本命名空间 / 并发限制"]
    A --> T[".test-space JSON\n研究冻结来源与分析块（测试空间）"]
```

**前端。** `frontend/` 使用 Next.js App Router、React 19、TypeScript、SWR 和 Recharts；视觉样式为 Tailwind v4。Next.js 页面调用同源 `/api/*`，由运行配置代理到 FastAPI；研究对象的测试空间读写通过 `research-api/*` Route Handlers 转发。

**后端。** `backend/app.py` 装配 FastAPI、13 个业务路由、`TTLCache`、数据版本容器、导出任务内存存储和测试空间文件存储。`service_*.py` 负责聚合编排，`queries/*.py` 只生成固定来源的 SQL，`schemas/*.py` 规定响应契约。

**数据库边界。** `backend/db_config.py` 仅允许数据库名 `Employ26`；`backend/db.py` 仅允许单条 `SELECT` 或 `WITH`，连接会话带 `default_transaction_read_only=on`。当前默认连接池是 `pool_size=20`、`max_overflow=20`，而应用交互并发默认值为 4。

### 1.2 前端页面清单

|路由|当前职责|升级定位|
|-|-|-|
|`/`|Landing，研究流程与环境提示|保留，作为统一首页|
|`/workbench`、`/obey-demo`|当前研究工作区/演示入口|应收敛到正式研究首页与研究工作区|
|`/research`、`/research/new`、`/research/[id]`|研究库、新建研究、研究工作区|保留并升级为服务端权威研究闭环|
|`/data`|数据中心加载器与能力目录|本轮数据中心主入口|
|`/jobs`|招聘数据页，已有筛选、趋势与分布组件|改造成第一套统一专题仪表盘模板|
|`/occupations`|职业匹配图表页|迁入“职业匹配”专题板块|
|`/skills`|技能需求图表页|迁入“技能需求”专题板块|
|`/major`|专业需求图表页|迁入“专业需求”专题板块|
|`/annotations`|标注分析图表页|迁入“标注分析”专题板块|
|`/trends`|趋势变化页|迁入“趋势变化”专题板块|
|`/detail`|明细筛选、排序、分页、抽屉|保留并升级为统一 URL 状态和 500 行导出边界|
|`/dictionary`|数据字典|保留，改用能力注册表驱动中文目录|
|`/exports`|导出配置入口|升级为导出中心|
|`/catalog`、`/docs/*`、`/methodology`|数据目录、文档、方法说明|兼容参考，明确用户可见边界|
|`/maintenance`|维护边界说明|后续升级为轻量维护中心|

### 1.3 后端 API 清单

下表为当前 FastAPI 已注册 API（不含 Next.js `research-api/*` 的前端代理 Route Handlers）。`GET /api/health` 为健康检查。

|分组|当前端点|
|-|-|
|数据中心|`GET /api/data-center/capabilities`；`GET /api/data-center/capabilities/{board_id}`；`POST /api/data-center/query`|
|研究查询与分析块|`GET /api/research/registry`；`POST /api/research/query`；`POST /api/research/samples`；`POST/GET /api/research/{research_id}/blocks`；`PATCH/DELETE /api/research/{research_id}/blocks/{block_id}`；`GET /api/research/{research_id}/blocks/{block_id}/export.csv`|
|导出任务|`POST /api/exports/jobs`；`GET /api/exports/jobs/{job_id}`；`POST /api/exports/jobs/{job_id}/cancel`；`POST /api/exports/jobs/{job_id}/retry`；`POST /api/exports/jobs/{job_id}/download-authorization`；`GET /api/exports/downloads/{token}`|
|招聘、总览与趋势|`GET /api/overview/metrics`、`/trends`、`/distributions`；`GET /api/jobs/distributions`、`/trends`、`/filter-options`；`GET /api/trends/periods`、`/data`|
|职业、技能、专业、标注|`GET /api/occupations/distributions`；`GET /api/skills/distributions`；`GET /api/major/metrics`、`/distributions`；`GET /api/annotations/distributions`|
|明细与字典|`GET /api/detail/records`、`/record/{rid}`、`/export`、`/filter-options`；`GET /api/dictionary`|
|历史报告|`GET /api/report/overview`、`/jobs`、`/occupations`、`/skills`、`/major`、`/annotations`、`/trends`|

### 1.4 关键数据流

```text
用户
↓
Next.js 页面（/data、/jobs、/research/[id] 等）
↓
SWR / fetch：编辑条件、最近一次成功查询、当前显示结果分离
↓
Next.js /api 代理 或 research-api Route Handler
↓
FastAPI Router（routers/data_center.py、routers/research.py 等）
↓
Service（service_research.py、service_jobs.py 等）
↓
查询注册表白名单（research_registry.py / query_registry.py）
↓
固定且参数绑定的 SELECT/WITH SQL（queries/*.py）
↓
db.fetch_rows()：只读会话、语句堆叠拦截、超时
↓
PostgreSQL Employ26 分析副本
↓
public.mv_dash_* 物化视图 / 受限明细来源
```

研究与导出的旁路数据流目前是：查询成功结果 → 冻结查询来源/分析块 → `.test-space` JSON 或进程内 `ExportJobStore` → 导出渲染器。它适用于测试闭环，不满足正式的事务、权限、7 天持久化、重启恢复与审计要求。

---

## 2. 第二阶段：需求映射

难度按当前代码与数据基础估算：低（1–3 人日）、中（4–8 人日）、高（9–15 人日）、很高（需跨服务/数据库/基础设施并经授权）。

|需求|当前实现|缺失或需增强部分|难度|
|-|-|-|---|
|研究首页“数据中心 + 研究库”双入口|已有 Landing、`/data`、`/research`|研究首页职责收敛、数量/最近研究来自服务端、状态与返回路径统一|中|
|八个数据中心板块目录|`query_registry.py` 已列八板块，`/data` 有加载器|能力卡必须来自实时能力矩阵；未支持板块不能伪装可查|中|
|六个统一专题仪表盘|存在 jobs/occupations/skills/major/annotations/trends 历史页面|统一查询状态、同构图表/表格/分析块/无结果骨架尚未统一|高|
|年、半年、季度、月与比较|历史 `/trends` 支持部分粒度|公开 data-center 注册表明确 `period_supported=false`，缺少连续区间、环比、同比与完整月判断|高|
|广东完整 21 市行政边界地图|有 21 市映射和 Top N 城市视图|仅 4 个映射后城市、非完整 21 城；缺 GeoJSON 来源/许可/版本和全量聚合|很高（先数据）|
|地图/城市排名/趋势/平台/表格联动|图表组件与固定查询存在|缺统一查询结果模型、联动协议、完整城市数据与过时响应保护验证|高|
|真实筛选（时间、城市、平台、行业等）|历史 jobs/detail 有筛选；研究注册表字段有角色说明|已审计 data-center 12 组合拒绝 `period`、`filters`；需逐个注册真实 SQL 能力|很高|
|职业/技能/专业/标注专题分析|各历史页和部分聚合视图存在|筛选、全量覆盖、样本回溯、质量层、通用模板与验收未完整|高|
|明细查询与 URL 状态|`/detail` 已有筛选、服务端排序分页、记录抽屉|需求的字段可用性/覆盖率、URL 恢复、正式 500 行强制限制及安全验证需重审|中-高|
|数据字典|`/dictionary`、`/catalog` 已存在|应以正式能力注册表生成“可筛选/分组/导出”字段，不暴露物理结构|中|
|分析块加入研究|已有研究查询、冻结来源、块 CRUD|需确保仅成功结果可加入、原子持久化、版本关联、并发修订与权限|高|
|研究库、快照、归档、恢复|页面与测试空间对象已存在|目前 `.test-space` 非正式权威存储；缺服务端数据库模型/乐观锁/权限|很高|
|PDF/Word/Excel/CSV/ZIP|当前目录存在相关导出模块及任务 API；旧报告支持 PDF/Markdown|须独立验证真实文件、异步任务、7 天持久化、失败/取消/安全下载与结果一致性|很高|
|明细 500 行导出上限|需求已冻结；`/detail` 当前前端常量显示为 50,000|必须后端强制 500，501 明确拒绝；禁止仅前端限制|中|
|半月更新、数据版本缓存失效|`DataVersionStore`、TTLCache、预热基础已存在|当前版本是占位符，物化视图无刷新版本；缺成功发布事件和缓存命名空间闭环|高|
|缓存、并发与超时|TTLCache、4/1/1 并发默认、语句/请求超时存在|需按真实部署进程校准；多实例 Redis 未授权且不可假设|高|
|响应式、键盘、200% 缩放、减少动态|已有部分组件与文档记录|三场景、六宽度、原生 200%、图表替代数据表仍有人工验收缺口|中-高|

---

## 3. 第三阶段：数据库能力核查

### 3.1 连接与安全能力

|项目|静态代码结论|2026-08-11 存档验证|
|-|-|-|
|目标数据库|只接受 `Employ26`，其他名称（含 `eps`）抛错|`current_database() = Employ26`|
|会话写保护|连接参数强制 `default_transaction_read_only=on`；访问层仅 SELECT/WITH|默认与当前事务均为 `on`|
|连接超时|连接 4 秒、数据库访问可带请求/语句截止时间|已记录只读探针；未形成新版性能基线|
|连接池|默认 20 + 20 溢出，`pool_pre_ping=True`|未核实 API 实例数；需防止总连接数超过数据库承载|

### 3.2 已确认的数据对象与物化视图能力

存档验证记录为 **54 张 `mv_dash_*` 物化视图**；本次静态审计确认下面对象被当前代码直接引用。这里只列实现所需的逻辑数据源，而非向普通前端暴露物理表名。

|领域|已引用聚合来源|可直接支撑的已核验能力|限制|
|-|-|-|---|
|招聘总量与时间|`mv_dash_total_jobs`、`mv_dash_trends`|42 个自然月的原始招聘信息记录趋势|完整月标记未建立；暂无任意周期筛选|
|平台|`mv_dash_platform_dist`|3 个平台构成|无已注册平台筛选组合|
|城市|`mv_dash_city_top`|城市 Top N 及映射后 4 城，合计 4,973,063 条|不是完整 21 城，不能上线地图|
|职业|`mv_dash_occ_major`、`mv_dash_occ_platform`|8 个职业大类、平台×职业 24 点|职业匹配子集语义须持续声明|
|技能|`mv_dash_hard_top`、`mv_dash_soft_dimension`、`mv_dash_hard_by_major`、`mv_dash_soft_by_major`、`mv_dash_hard_by_city`|硬技能 Top N、软技能维度、职业×技能类别|关联条次不可当作招聘记录数；城市仍 Top N；部分组合无可逆样本|
|专业|`mv_dash_major_name`、`mv_dash_trend_major_monthly` 及专业分布视图|836 个专业 Top N、月份×专业 29,115 点|关联条次，不可跨专业求和；无任意筛选|
|旧专题页|职业、技能、专业、标注、趋势 SQL 文件引用的额外 `mv_dash_*`|遗留专题页面的数据展示|仍须逐字段核验是否满足新统一查询协议|
|明细/回溯|`recruitment_jobs_normalized`、`occupation_detail_matches` 等受限来源|月份、平台、城市、职业四类有限样本回溯|不是所有技能/专业组合均可回溯|

### 3.3 已核验、可直接开发的图表

下列图表可以在**不增加数据库对象**的前提下开发或重构，但必须保留当前限制：

1. 月度原始招聘信息记录折线（`mv_dash_trends`）。
2. 三来源平台构成横向条形/数据表（`mv_dash_platform_dist`）。
3. 城市 Top N 排名，明确标注为“Top N 局部覆盖”，不能伪装为广东全量地图（`mv_dash_city_top`）。
4. 职业大类分布与平台×职业矩阵（`mv_dash_occ_major`、`mv_dash_occ_platform`）。
5. 已处理技能的 Top N/类别分布、职业×技能类别矩阵（单位为“条次”）。
6. 专业 Top N 及月份×专业表格/受限趋势（单位为“条次”）。

### 3.4 必须先获得数据库或数据治理支持的能力

|目标能力|所需新增/核验数据支持|上线前退出条件|
|-|-|-|
|完整 21 市地图|21 市完整聚合，准确行政 GeoJSON（来源、版本、许可证），市名标准化与未映射分母|查询每次返回恰好 21 个可比地市或明确缺失；合计和分母可解释|
|时间筛选与环比/同比|日期范围可参数化的安全聚合；完整周期登记表或等价元数据|年/半年/季度/月与连续区间真实影响 SQL；不完整期降级可见|
|任意城市/平台/行业等筛选|逐板块字段白名单、覆盖率、基数、索引/聚合证据、参数绑定 SQL|前端仅展示注册且真正改变查询结果的字段|
|NLP 四质量层|已验证/高置信/探索/未匹配/未处理的来源列与可复现规则|`quality_filter_applied=true`，分母与未纳入数据透明|
|正式数据版本|成功数据批次 ID、刷新时间、发布状态|缓存键与研究快照能锁定/区分数据版本|
|完整导出字段|字段字典、脱敏与覆盖率规则、明细查询的稳定排序|导出内容与当前成功查询/冻结分析块一致|

---

## 4. 第四阶段：开发路线（MVP → 完善 → 优化）

时间为单名熟悉代码库工程师的工作日估算，不包含等待数据方提供能力、用户验收或生产变更审批。所有代码工作开始前先从干净基线建立独立工作树，且不混入本审计发现的现有未提交修改。

### Phase 0：MVP 前置事实核查（5–8 人日）

|项|内容|
|-|-|
|目标|建立八板块正式能力矩阵，冻结哪些控件可上线、哪些必须隐藏|
|修改文件|只新增 `docs/verification/` 能力矩阵和查询证据；**不改生产代码或数据库**|
|核查对象|字段、时间范围、完整月、21 市、过滤/分组、样本回溯、导出、质量层、数据版本、索引/EXPLAIN、API 实例数、连接池与更新流程|
|验收标准|每个候选筛选、图表与导出字段可映射到实际只读来源；未支持项明确关闭；无 DDL/DML/刷新|

### Phase 1：MVP 统一查询与仪表盘框架（10–14 人日）

|项|内容|
|-|-|
|目标|将已核验的“招聘数据”做成第一套真实、可复用的专题仪表盘模板|
|主要修改文件|`backend/query_registry.py`、`backend/query_contracts.py`、`backend/routers/data_center.py`、`backend/service_research.py`、`backend/queries/research_sql.py`；`frontend/components/data-center/data-center-shell.tsx`、`data-center-loader.tsx`、`frontend/lib/data-center/query-state.ts`、`frontend/lib/api.ts`、相关测试|
|实现边界|三态查询模型（编辑条件/已应用条件/成功结果）；只注册阶段 0 已证明的变量；保留旧结果；取消或序列号防旧响应覆盖；图表与对应表格共用同一成功结果|
|验收标准|固定注册组合真实请求；失败不清空成功结果；无结果不伪造零值；图表、摘要、表格数值一致；后端拒绝未注册字段|

### Phase 2：MVP 研究首页与数据中心（6–9 人日）

|项|内容|
|-|-|
|目标|建立研究首页双入口、数据中心八板块目录和真实可查询状态|
|主要修改文件|`frontend/app/research/page.tsx`、`frontend/app/data/page.tsx`、`frontend/components/data-center/*`、`frontend/components/product-nav.tsx`、`backend/routers/data_center.py`、能力矩阵测试|
|实现边界|研究首页不加载八套图表；能力卡显示更新时间、支持范围和不可用状态；历史业务页保留兼容入口，暂不同时重写|
|验收标准|数据中心和研究库均有清晰入口；8 板块与注册表一致；无来源的功能不出现可执行查询按钮；键盘/触控可完成进入与返回|

### Phase 3：MVP 广东 21 市地图与招聘仪表盘闭环（12–18 人日，取决于数据准备）

|项|内容|
|-|-|
|目标|仅在阶段 0 确认完整聚合后，实现完整 21 市地图、城市排名、趋势、平台构成和表格联动|
|主要修改文件|新增 `frontend/components/data-center/guangdong-map.tsx`、地图 GeoJSON 许可记录；更新 `data-center-shell.tsx`、图表组件、`research_registry.py`、`queries/research_sql.py`、查询/地图/可访问性测试|
|前置条件|完整 21 市聚合 + 行政边界来源/许可证 + 可解释分母；任一缺失则仅保留城市列表/Top N，不开发“完整地图”|
|验收标准|21 城均可鼠标、键盘、触控选中；地图与排名/表格联动；移动端城市列表优先；地图有数值图例、文字摘要和表格替代；合计和缺失说明可回溯|

### Phase 4：完善其余板块与明细（18–28 人日）

|项|内容|
|-|-|
|目标|以统一协议逐一迁入职业、技能、专业、标注、趋势、明细和字典|
|主要修改文件|`backend/research_registry.py`、`query_registry.py`、各 `queries/*_sql.py`、`service_*.py`、`routers/*.py`、`schemas/*.py`；对应 `frontend/app/*/page.tsx` 与 `components/*-charts.tsx`；`frontend/lib/data-center/query-state.ts`、`frontend/tests/*`|
|实施方法|每个板块一个小批次：先能力矩阵和失败测试，再注册 API 契约，再模板渲染与可访问性；不支持的样本回溯/筛选不显示|
|验收标准|六个仪表盘和明细页面只显示真实作用于后端的变量；时间比较按自然周期正确；明细排序/分页服务端执行；URL 仅保存允许状态|

### Phase 5：完善研究库、快照和分析块（10–16 人日）

|项|内容|
|-|-|
|目标|从测试空间升级为服务端权威的研究、分析块、版本与快照能力|
|主要修改文件|`backend/research_core.py`、`research_analysis_blocks.py`、`frozen_query_sources.py`、`routers/research.py`、`schemas/research.py`；`frontend/components/research-workspace.tsx`、`research-analysis-blocks.tsx`、`research-library.tsx`；持久化迁移设计和测试|
|关键决策|数据持久化选型、认证尚未在本轮授权；先完成受控测试空间的服务端存储契约与乐观锁设计，数据库持久化/迁移另行授权|
|验收标准|只有成功结果能加入研究；块冻结查询、筛选、图表/表格与数据版本；编辑冲突不静默覆盖；归档、恢复、快照和主动更新有测试|

### Phase 6：完善真实导出与导出中心（12–20 人日）

|项|内容|
|-|-|
|目标|将 CSV → XLSX → PDF → DOCX → ZIP 变为可验证的真实产物与任务流程|
|主要修改文件|`backend/export_csv.py`、`export_xlsx.py`、`export_documents.py`、`export_jobs.py`、`routers/exports.py`、`schemas/exports.py`；`frontend/app/exports/page.tsx`、`components/export-configurator.tsx`、`export-job-list.tsx`；各导出测试|
|关键约束|后端强制明细 500 行；产物保存 7 天；下载短令牌；格式与扩展名一致；PDF/Word 不泄露 SQL/物化视图；CSV 防公式注入|
|验收标准|五种格式均实际生成、解析并用常用软件打开；中文/类型/行数/工作表/Zip 内容正确；失败、取消、过期、重试及权限边界均被测试|

### Phase 7：优化数据版本、缓存、性能与运行边界（8–14 人日 + 真实环境观测）

|项|内容|
|-|-|
|目标|让数据批次、缓存、连接池、预热和导出并发在真实部署模型下可控|
|主要修改文件|`backend/data_version.py`、`cache.py`、`config.py`、`db.py`、启动/更新脚本与性能验证文档；必要时新增受控基础设施配置（须单独授权）|
|实施边界|先测量后优化；单实例可用有上限的进程内缓存；多实例 Redis、连接池调整、索引/物化视图/服务改动均须独立授权|
|验收标准|新数据版本不命中旧缓存；同键并发合并；交互/导出/预热限流独立；冷/热查询、序列化、响应量和导出耗时有证据|

### Phase 8：最终验收与发布前门槛（8–12 人日）

|项|内容|
|-|-|
|目标|完成需求文档三个端到端场景和安全、文件、可访问性、性能验收|
|修改文件|测试、验证记录、用户操作手册；不在该阶段擅自部署或改数据库|
|验收标准|三个场景；六个宽度；原生 200% 缩放；键盘与 reduced-motion；所有导出；查询安全；只读数据库；性能证据；用户最终审核。部署需另行明确授权|

---

## 5. 第五阶段：风险与处置建议

|风险类别|风险事实|影响|处置与门槛|
|-|-|-|-|
|数据库性能|`mv_dash_trend_major_monthly` 已有约 29,115 个点，数据分析副本体量大；连接池上限 40/进程而实例数未核实|复杂聚合、导出或预热可能挤压交互请求|先做只读 EXPLAIN 和冷/热测量；交互、导出、预热独立限流；任何索引、视图刷新或数据库参数调整均需单独授权|
|数据完整性|城市仅 Top N；完整月、质量层、刷新版本缺失|地图/趋势/筛选可能产生误导性结论|阶段 0 能力矩阵是硬门槛；无完整 21 城不展示完整地图；无质量列不显示“已筛选”|
|API 设计|历史专题 API 与新统一 data-center API 并存；当前公开注册表不接受筛选/周期|前端可能出现“控件显示但结果不变”、契约碎片化|以统一注册表作为唯一真源；版本化 DTO；每个显示变量必须有后端契约和集成测试|
|前端状态管理|SWR、局部 state、URL、研究草稿、异步请求并存|旧响应覆盖新结果；加载/失败时误把旧结果加入研究|明确编辑/已应用/结果三态；请求序列/AbortController；分析块只接收匹配当前成功查询 ID 的结果|
|图表一致性|历史组件多、指标单位混合（条 vs 条次）、Top N 与全量并存|视觉一致但统计含义错误|建立 ChartSpec：指标、单位、分母、范围、质量、版本、可比性、表格与摘要是必填字段；禁止双 Y/饼/雷达/3D|
|研究与导出持久化|当前 `.test-space` JSON 与进程内导出任务会随重启丢失|无法满足 7 天保存、审计、下载授权和并发编辑|正式存储模型、保留策略、清理任务、权限和审计设计完成前，不承诺生产导出中心|
|安全与权限|当前无应用登录，存档验证中仍使用高权限 PostgreSQL 用户|测试环境边界不能替代真实授权|创建最小权限只读 DB 账号、服务端鉴权、下载授权、审计日志须在生产阶段单独授权|
|维护成本|八板块各自 SQL/图表/字段规则容易漂移|新增字段或数据版本后回归范围不可控|能力注册表、组件模板、契约测试和数据版本发布清单作为唯一维护接口；避免每页私有筛选逻辑|

---

## 6. 建议的下一步与确认项

1. **先确认本实施计划的产品边界。** 本计划假定目标仍是面向项目核心负责人的内部科研工作台，不将其扩展为政府/企业公开展示平台。
2. **授权阶段 0 的只读核查范围。** 需要确认可使用哪一套隔离数据库、数据库账号与服务器环境，以及是否允许只读 `EXPLAIN`。
3. **确认优先 MVP。** 建议依次为：招聘数据统一仪表盘 → 完整 21 市地图（取决于数据）→ 分析块/研究库 → 导出中心；而不是同时重做八页。
4. **单独决定数据库/基础设施事项。** 完整城市聚合、质量层、数据版本、正式持久化、Redis、索引、物化视图刷新、账户与部署均不在本文件授权范围内。

在收到确认前，不开始编码、不修改数据库、不刷新物化视图、不部署，也不提交 Git。
