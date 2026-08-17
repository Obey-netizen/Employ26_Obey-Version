# OBEY-000 正式只读能力矩阵

> 核查日期：2026-08-15
> 决策：OBEY-000
> 边界：本矩阵只使用本工作树的静态源码和既有、已脱敏的验证记录；本次未连接数据库、服务器、缓存、部署或外部系统。招聘信息记录不等于真实岗位空缺、招聘人数或就业人数。

## 采用规则

- `implement` 仅代表已有的、固定白名单只读查询可以被后续统一能力层等价承接；它不表示页面、地图、导出或数据版本已经上线。
- `hide` 表示当前正式证据不足、字段/范围不完整，或旧能力不符合本次需求时，界面不得展示该控件。
- `requires-separate-authorization` 表示 Redis、索引、物化视图、DDL、数据发布、进程/部署或同等外部运行变更；本任务不授权这些操作。
- “未记录”是事实限制，不可用当前日期、源码常量或旧页面标签推断最小/最大可用日期、空值数、完整月、完整 21 城或正式数据版本。

## 已核实的只读基础

既有服务器只读验证记录了 12 个 `research_registry.py` 固定组合：所有组合的 API `returned_value` 与对应来源物化视图 `SUM(value)` 一致；其中月份、平台、城市和职业四类各抽查 3 条有限样本，证据编号一致。它同时明确：城市仅为 Top N 局部来源、NLP 质量层没有来源列、没有物化视图刷新版本。该记录支持下列精确范围的 `implement` 行，不能外推到新筛选、地图、导出或运行配置。

| 编号 | 当前可承接的固定组合 | 已验证结果点 / 返回合计 | 范围限制 |
|---|---|---:|---|
| R01 | 月份原始招聘信息记录数 | 42 / 10,520,753 | 具体最小/最大可用日期、完整月未记录 |
| R02 | 平台原始招聘信息记录数 | 3 / 10,520,753 | 全量视图，不代表跨平台可比性已另行确认 |
| R03 | 标准化城市 Top N 原始招聘信息记录数 | 4 / 4,973,063 | 仅 Top N 局部，不能称完整 21 城 |
| R04 | 职业大类职业匹配招聘信息记录数 | 8 / 10,520,753 | 职业匹配子集 |
| R05 | 平台 × 职业大类 | 24 / 10,520,753 | 职业匹配子集 |
| R06 | 硬技能 Top N 关联条次 | 15 / 3,515,510 | 条次、Top N 局部，非招聘信息记录总数 |
| R07 | 软技能维度关联条次 | 5 / 6,761,916 | 条次、已处理子集 |
| R08 | 职业 × 硬技能类别 | 61 / 11,959,555 | 条次、已处理子集；无可逆样本规则 |
| R09 | 城市 × 硬技能类别 | 24 / 4,453,720 | 条次、Top N 局部；无可逆样本规则 |
| R10 | 专业名称 Top N 关联条次 | 836 / 15,699,775 | 条次、Top N 局部 |
| R11 | 月份 × 专业名称关联条次 | 29,115 / 15,699,775 | 条次、专业匹配子集；无可逆样本规则 |
| R12 | 注册表元数据 | 4 指标、8 变量、12 组合、21 城名称/代码 | 21 城是标准化名称登记，不是完整 21 城聚合证明 |

## 对八个板块的实施门槛

| 板块 | 已可承接的精确只读内容 | 必须隐藏或另行授权的内容 |
|---|---|---|
| 招聘数据 | R01–R03；仅以“原始招聘信息记录数”表达 | 7 维任意筛选、完整 21 市地图、日期完整性、数据版本、缓存/部署调整 |
| 职业匹配 | R04–R05 | 任意过滤、明细展开、导出、NLP 质量层过滤 |
| 技能需求 | R06–R09；一律以关联“条次”表达 | 完整城市地图、单记录样本回溯、任意筛选/导出 |
| 专业需求 | R10–R11；一律以关联“条次”表达 | 任意筛选、单记录样本回溯、导出 |
| 标注分析 | 无 | 所有新指标、筛选、明细与导出 |
| 趋势变化 | 仅 R01 的已验证月度登记组合 | 任意周期、同比/环比、完整月和数据版本结论 |
| 数据明细 | R01–R05 的最多 20 条有限样本，仅在注册表准许的组合内 | 全量明细、未重新核查的排序/筛选、500 行 CSV 与其他格式导出 |
| 数据字典 | R12 的静态注册表元数据 | 字段覆盖率/空值、更新日期、数据版本和未经核实的能力声明 |

## 机器校验的控制行

下列隐藏 JSON 是测试读取的唯一机器接口；完整含义以本页表格及证据路径为准。`date_coverage`、`coverage_evidence` 和 `city_coverage` 保留已知限制，避免将缺失证据伪装为零值或完整覆盖。

<!-- OBEY_CAPABILITY_MATRIX
[
  {"area":"招聘数据","control":"月份原始招聘信息记录数","source":"public.mv_dash_trends","field_or_view":"month,value；R01","date_coverage":"42 个结果点；最小/最大可用日期与完整月状态未记录","filterable":"否：固定登记组合未接受筛选","groupable":"否","exportable":"否：没有与冻结来源一致的真实导出证据","city_coverage":"不适用","coverage_evidence":"10,520,753 returned_value；空值数未记录","route":"POST /api/research/query","decision":"implement","evidence_path":"docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md#5-注册表与查询计划；#6-api-与来源视图一致性；backend/research_registry.py"},
  {"area":"招聘数据","control":"平台原始招聘信息记录数","source":"public.mv_dash_platform_dist","field_or_view":"label,value；R02","date_coverage":"日期范围未记录","filterable":"否：固定登记组合未接受筛选","groupable":"否","exportable":"否","city_coverage":"不适用","coverage_evidence":"3 个结果点、10,520,753 returned_value；空值数未记录","route":"POST /api/research/query","decision":"implement","evidence_path":"docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md#6-api-与来源视图一致性；backend/research_registry.py"},
  {"area":"招聘数据","control":"城市 Top N 原始招聘信息记录数","source":"public.mv_dash_city_top","field_or_view":"label,value；R03","date_coverage":"日期范围未记录","filterable":"否：固定登记组合未接受筛选","groupable":"否","exportable":"否","city_coverage":"仅 4 个映射后结果点；Top N 局部","coverage_evidence":"4,973,063 returned_value；空值/未映射原始行总数未记录","route":"POST /api/research/query","decision":"implement","evidence_path":"docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md#6-api-与来源视图一致性；#8-错误和安全边界；backend/research_registry.py"},
  {"area":"招聘数据","control":"七维筛选与筛选后图表","source":"现有 JobsService/legacy 查询","field_or_view":"platform,city,start,end,education,experience,industry","date_coverage":"filter-options 可返回边界，但本次没有正式 min/max、空值和完整月核查","filterable":"源码存在入参；本次不将其列为已核实新控件","groupable":"未核实","exportable":"否：没有冻结来源一致性或 500 行限制证据","city_coverage":"未证明完整 21 城","coverage_evidence":"本次仅静态确认 /api/jobs 路由；没有当前实数、空值和安全参数结果","route":"GET /api/jobs/distributions；GET /api/jobs/trends","decision":"hide","evidence_path":"backend/routers/jobs.py；docs/superpowers/specs/需求文档_Obey_Version_Update.md#27-实施前正式事实核查"},
  {"area":"招聘数据","control":"完整 21 市地图与数据发布/缓存运行参数","source":"未核验","field_or_view":"地图边界、完整城市聚合、Redis、索引、物化视图、数据发布、进程和部署","date_coverage":"未建立完整月或发布版本","filterable":"不适用","groupable":"不适用","exportable":"不适用","city_coverage":"未证明；现有城市来源为 Top N","coverage_evidence":"既有验证明确排除完整 21 城和物化视图刷新版本","route":"未核验","decision":"requires-separate-authorization","evidence_path":"docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md#8-错误和安全边界；docs/superpowers/specs/需求文档_Obey_Version_Update.md#27-实施前正式事实核查"},
  {"area":"职业匹配","control":"职业大类职业匹配招聘信息记录数","source":"public.mv_dash_occ_major","field_or_view":"label,value；R04","date_coverage":"日期范围未记录","filterable":"否：固定登记组合未接受筛选","groupable":"否","exportable":"否","city_coverage":"不适用","coverage_evidence":"8 个结果点、10,520,753 returned_value；职业匹配子集，空值数未记录","route":"POST /api/research/query","decision":"implement","evidence_path":"docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md#6-api-与来源视图一致性；#7-代表性场景与样本；backend/research_registry.py"},
  {"area":"职业匹配","control":"平台×职业大类","source":"public.mv_dash_occ_platform","field_or_view":"platform,major,value；R05","date_coverage":"日期范围未记录","filterable":"否：固定登记组合未接受筛选","groupable":"是：来源已固定为平台×职业大类","exportable":"否","city_coverage":"不适用","coverage_evidence":"24 个结果点、10,520,753 returned_value；职业匹配子集，空值数未记录","route":"POST /api/research/query","decision":"implement","evidence_path":"docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md#6-api-与来源视图一致性；backend/research_registry.py"},
  {"area":"职业匹配","control":"任意职业筛选、详情与导出","source":"未核验","field_or_view":"职业层级、匹配分数、质量层、明细字段与导出字段","date_coverage":"未记录","filterable":"未核实","groupable":"未核实","exportable":"未核实","city_coverage":"未证明完整 21 城","coverage_evidence":"既有组合仅验证固定聚合与有限样本；没有这些控件的正式证据","route":"GET /api/occupations/distributions","decision":"hide","evidence_path":"backend/routers/occupations.py；docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md#8-错误和安全边界"},
  {"area":"技能需求","control":"硬技能 Top N 关联条次","source":"public.mv_dash_hard_top","field_or_view":"label,value；R06","date_coverage":"日期范围未记录","filterable":"否：固定登记组合未接受筛选","groupable":"否","exportable":"否","city_coverage":"不适用","coverage_evidence":"15 个结果点、3,515,510 returned_value；条次、Top N 局部；空值数未记录","route":"POST /api/research/query","decision":"implement","evidence_path":"docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md#6-api-与来源视图一致性；backend/research_registry.py"},
  {"area":"技能需求","control":"软技能维度关联条次","source":"public.mv_dash_soft_dimension","field_or_view":"label,value；R07","date_coverage":"日期范围未记录","filterable":"否：固定登记组合未接受筛选","groupable":"否","exportable":"否","city_coverage":"不适用","coverage_evidence":"5 个结果点、6,761,916 returned_value；条次、已处理子集；空值数未记录","route":"POST /api/research/query","decision":"implement","evidence_path":"docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md#6-api-与来源视图一致性；backend/research_registry.py"},
  {"area":"技能需求","control":"职业×硬技能类别","source":"public.mv_dash_hard_by_major","field_or_view":"major,series,value；R08","date_coverage":"日期范围未记录","filterable":"否：固定登记组合未接受筛选","groupable":"是：来源已固定为职业×硬技能类别","exportable":"否","city_coverage":"不适用","coverage_evidence":"61 个结果点、11,959,555 returned_value；条次、已处理子集；无可逆样本规则","route":"POST /api/research/query","decision":"implement","evidence_path":"docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md#6-api-与来源视图一致性；#7-代表性场景与样本；backend/research_registry.py"},
  {"area":"技能需求","control":"城市×硬技能类别","source":"public.mv_dash_hard_by_city","field_or_view":"city,series,value；R09","date_coverage":"日期范围未记录","filterable":"否：固定登记组合未接受筛选","groupable":"是：来源已固定为城市×硬技能类别","exportable":"否","city_coverage":"24 个结果点；Top N 局部，不是完整 21 城","coverage_evidence":"4,453,720 returned_value；条次、空值数未记录；无可逆样本规则","route":"POST /api/research/query","decision":"implement","evidence_path":"docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md#6-api-与来源视图一致性；#8-错误和安全边界；backend/research_registry.py"},
  {"area":"技能需求","control":"技能任意筛选、地图、单记录详情与导出","source":"未核验","field_or_view":"技能标签、类别、城市地图、明细和导出字段","date_coverage":"未记录","filterable":"未核实","groupable":"未核实","exportable":"未核实","city_coverage":"未证明完整 21 城","coverage_evidence":"既有验证明确未建立技能可逆样本规则；城市仅 Top N","route":"GET /api/skills/distributions","decision":"hide","evidence_path":"backend/routers/skills.py；docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md#7-代表性场景与样本；#8-错误和安全边界"},
  {"area":"专业需求","control":"专业名称 Top N 关联条次","source":"public.mv_dash_major_name","field_or_view":"label,value；R10","date_coverage":"日期范围未记录","filterable":"否：固定登记组合未接受筛选","groupable":"否","exportable":"否","city_coverage":"不适用","coverage_evidence":"836 个结果点、15,699,775 returned_value；条次、Top N 局部；空值数未记录","route":"POST /api/research/query","decision":"implement","evidence_path":"docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md#6-api-与来源视图一致性；backend/research_registry.py"},
  {"area":"专业需求","control":"月份×专业名称关联条次","source":"public.mv_dash_trend_major_monthly","field_or_view":"period,label,value；R11","date_coverage":"29,115 个结果点；具体最小/最大可用日期、完整月未记录","filterable":"否：固定登记组合未接受筛选","groupable":"是：来源已固定为月份×专业名称","exportable":"否","city_coverage":"不适用","coverage_evidence":"15,699,775 returned_value；专业匹配子集、条次、无可逆样本规则","route":"POST /api/research/query","decision":"implement","evidence_path":"docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md#6-api-与来源视图一致性；#7-代表性场景与样本；backend/research_registry.py"},
  {"area":"专业需求","control":"专业任意筛选、城市地图、单记录详情与导出","source":"未核验","field_or_view":"专业、学科、城市、明细和导出字段","date_coverage":"未记录","filterable":"未核实","groupable":"未核实","exportable":"未核实","city_coverage":"未证明完整 21 城","coverage_evidence":"既有验证明确未建立专业可逆样本规则","route":"GET /api/major/metrics；GET /api/major/distributions","decision":"hide","evidence_path":"backend/routers/major.py；docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md#7-代表性场景与样本"},
  {"area":"标注分析","control":"标注指标、筛选、分组、明细和导出","source":"未核验","field_or_view":"任务、标注员、选择、耗时、覆盖率与导出字段","date_coverage":"未记录","filterable":"未核实","groupable":"未核实","exportable":"未核实","city_coverage":"不适用","coverage_evidence":"仅静态确认旧组合路由；没有当前来源、覆盖率、空值、日期或导出验证","route":"GET /api/annotations/distributions","decision":"hide","evidence_path":"backend/routers/annotations.py；docs/superpowers/specs/需求文档_Obey_Version_Update.md#27-实施前正式事实核查"},
  {"area":"趋势变化","control":"月度原始招聘信息记录趋势","source":"public.mv_dash_trends","field_or_view":"month,value；R01 的趋势显示","date_coverage":"42 个结果点；最小/最大可用日期、完整月和可比性状态未记录","filterable":"否：固定登记组合未接受筛选","groupable":"否","exportable":"否","city_coverage":"不适用","coverage_evidence":"10,520,753 returned_value；该行只承接月度固定聚合，不承接增长结论","route":"POST /api/research/query","decision":"implement","evidence_path":"docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md#6-api-与来源视图一致性；backend/research_registry.py"},
  {"area":"趋势变化","control":"年/季/月切换、同比/环比、增长排序与导出","source":"未核验","field_or_view":"granularity,growth_mode,start,end、增长率和导出字段","date_coverage":"现有路由可选参数不构成完整期或可比性证据","filterable":"未核实","groupable":"未核实","exportable":"未核实","city_coverage":"不适用","coverage_evidence":"本次没有这些控制的来源、空值、日期边界、参数安全及结果核对","route":"GET /api/trends/periods；GET /api/trends/data","decision":"hide","evidence_path":"backend/routers/trends.py；docs/superpowers/specs/需求文档_Obey_Version_Update.md#27-实施前正式事实核查"},
  {"area":"数据明细","control":"已登记聚合的有限招聘信息样本","source":"research_registry.py (bounded_detail)","field_or_view":"月份、平台、城市、职业；最多 20 条样本","date_coverage":"跟随已登记聚合；具体样本日期范围未汇总","filterable":"否：样本必须从已执行的固定证据点取得","groupable":"否","exportable":"否","city_coverage":"城市仅可来自 Top N 局部聚合","coverage_evidence":"月份、平台、城市、职业各抽查 3 条，evidence_id 一致；不是完整明细","route":"POST /api/research/samples","decision":"implement","evidence_path":"docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md#7-代表性场景与样本；backend/routers/research.py；backend/research_registry.py"},
  {"area":"数据明细","control":"明细筛选、关键词、排序和分页","source":"现有 DetailService/legacy 查询","field_or_view":"7 个筛选、keyword、sort、order、page、page_size","date_coverage":"未记录","filterable":"源码存在入参；本次不将其列为已核实新控件","groupable":"否","exportable":"未核实","city_coverage":"未证明完整 21 城","coverage_evidence":"本次仅静态确认路由，未取得字段覆盖、空值、排序白名单或安全结果的正式记录","route":"GET /api/detail/records；GET /api/detail/record/{rid}","decision":"hide","evidence_path":"backend/routers/detail.py；backend/service_detail.py；docs/superpowers/specs/需求文档_Obey_Version_Update.md#28-测试与验收"},
  {"area":"数据明细","control":"CSV 与 PDF/Word/Excel/ZIP 导出","source":"legacy CSV 流与 legacy ReportService","field_or_view":"CSV 10 列；报告为内存 Markdown/PDF；Word、Excel、ZIP 未见实现证据","date_coverage":"导出来源的可用日期范围未记录","filterable":"未核实为冻结来源一致的筛选","groupable":"不适用","exportable":"现有 CSV 注释为 50,000 行；与本次 500 行门槛不一致，且没有五格式生成/打开证据","city_coverage":"导出范围未证明完整 21 城","coverage_evidence":"静态源码显示 CSV 和 fpdf2；本次没有生成、解析和打开验证","route":"GET /api/detail/export；GET /api/report/{page}","decision":"hide","evidence_path":"backend/routers/detail.py；backend/routers/report.py；backend/service_report.py；docs/superpowers/specs/需求文档_Obey_Version_Update.md#17-真实导出；#28-测试与验收"},
  {"area":"数据字典","control":"研究注册表元数据","source":"research_registry.py","field_or_view":"4 metrics、8 variables、12 combinations、21 个城市名称/代码；R12","date_coverage":"注册表明确完整月标记尚未建立","filterable":"仅元数据标示允许角色；不代表任意组合可执行","groupable":"仅 12 个固定组合中的 group_by","exportable":"否","city_coverage":"21 个标准化名称/代码登记；不构成完整聚合","coverage_evidence":"静态注册表计数 4/8/12/21；来源数据空值和日期边界未记录","route":"GET /api/research/registry","decision":"implement","evidence_path":"backend/research_registry.py；backend/routers/research.py；docs/verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md#5-注册表与查询计划"},
  {"area":"数据字典","control":"字段覆盖率、空值、更新日期、数据版本和导出能力标记","source":"未核验","field_or_view":"字典所需的类型、单位、适用板块、筛选/分组/导出、更新时间字段","date_coverage":"未建立正式数据发布版本、完整月或可用日期边界","filterable":"未核实","groupable":"未核实","exportable":"未核实","city_coverage":"不适用","coverage_evidence":"本次没有源元数据查询结果；不得从说明文字推断覆盖率或更新时间","route":"GET /api/dictionary/data","decision":"hide","evidence_path":"backend/routers/dictionary.py；docs/superpowers/specs/需求文档_Obey_Version_Update.md#27-实施前正式事实核查"}
]
-->

## 运行与导出审计摘要

| 项目 | 静态或既有证据 | 本阶段决定 |
|---|---|---|
| 数据库访问 | `DashboardDBConfig` 只允许 `Employ26`，会话选项为 `default_transaction_read_only=on`；访问层仅接受单条 `SELECT`/`WITH` | 保持只读；不连接、不执行查询 |
| 连接池 | 代码为 `pool_pre_ping=True`、`pool_size=20`、`max_overflow=20` | 当前进程数、真实池占用和容量未核实；不得调参 |
| 缓存 | 进程内 `TTLCache`，内存字典、线程锁、single-flight；`get_settings()` 默认 TTL 21,600 秒，`Settings` 字面默认 30 天 | 不存在 Redis 证据；缓存拓扑、失效和版本发布必须另行授权 |
| 预热与进程 | `create_app()` 在单个 FastAPI 进程内创建服务并异步串行预热；启动脚本会启动一个 API 子进程 | 真实 API/Web 进程数、命令行和运行状态未读取；不得部署或重启 |
| 数据发布信号 | 未找到正式数据刷新版本或发布成功信号 | 不能使缓存跨版本可用，也不能宣称数据已更新 |
| 现有导出 | 明细 CSV 流、报告 Markdown/PDF；本地测试空间新增冻结分析块 CSV、XLSX、PDF、DOCX、ZIP，后端 API、格式解析及 XLSX/PDF/Word 实际打开验证已覆盖 | 已验证路径限于冻结分析块：CSV 可直接下载或经受控任务授权下载；XLSX、PDF、DOCX、ZIP 仅经 `POST /api/exports/jobs` 创建受控任务、再以短期不透明授权 URL 下载。所有工件只来自 FastAPI 冻结块；任意明细与全量导出继续隐藏 |
| 产物位置 | 现有明细与报告端点是流式内存响应；冻结块 CSV/XLSX/PDF/DOCX/ZIP 导出任务在本地测试进程内暂存已生成字节，仅在任务完成、未过期且取得短期授权后返回 | 未找到已授权的正式持久化导出目录或 7 天清理证据；不得把本地测试进程内实现表述为正式生产产物存储；持久化/后台方案仍待授权 |

## 交接结论

后续实现只能编码本页 `implement` 行所述的精确、固定、只读注册组合；不能把“现有旧路由存在”扩张为已核实能力。本地测试空间中由 FastAPI 冻结分析块生成的 CSV、XLSX、PDF、DOCX、ZIP 是例外：CSV 支持直接下载或经已完成任务的短期不透明授权 URL 下载；其余四种格式仅经已完成任务的短期不透明授权 URL 下载。它们均不构成任意明细、全量导出或正式持久化后台任务的授权。任何新增筛选、排序、全量明细、完整 21 市地图、数据发布、Redis、索引、物化视图、DDL、后台基础设施或部署，必须先获得独立授权并补充真实只读证据。
