# Employ26 测试报告

## 2026-08-16 — 广东 21 市 Top N 地图

### 范围

- 目标：以现有 `records-by-standard-city-top` 城市 Top N 公开结果显示广东 21 市地图；当前未返回城市显示为灰色“暂无数据”，不等于数值 0。
- 数据边界：只使用前端既有公开 `label/value` 与 `/api/research/registry` 的 21 市目录；不新增后端 API、SQL、筛选或数据库操作。
- 地图资产：`frontend/public/geo/guangdong-prefecture-cities.geojson`，来源与项目权利方授权记录见相邻 `guangdong-prefecture-cities.LICENSE.md`。

### 自动化验证

|命令|结果|证据|
|-|-|-|
|`npx vitest run tests/guangdong-city-map.test.ts tests/guangdong-city-map.component.test.tsx tests/data-center-shell.test.tsx --environment jsdom`|通过|3 个测试文件、15 项测试通过；覆盖 21 市边界合同、灰色非零语义、未登记城市拒绝、列表/SVG 键盘选择、成功/失败保留结果标识与板块切换边界。|
|`npm run test:ui`|通过|16 个测试文件、42 项测试通过。|
|`node node_modules/typescript/bin/tsc --noEmit`|通过|退出码 0；无 TypeScript 诊断输出。|
|`npm run lint`|通过|退出码 0；无 ESLint 诊断输出。|
|PowerShell GeoJSON 合同检查|通过|21 个 Feature、21 个唯一 `adcode`、全部 `MultiPolygon`。|

### 可访问性与交互检查

- 自动化通过：灰色文本明确显示“暂无数据（当前数据源未返回，不等于 0）”；城市列表按钮具有可访问名称与 `aria-pressed`；表格具有 `aria-label="广东城市数据表"`；SVG 城市边界具有 Tab 焦点，Enter 与 Space 均可选择城市；图例、文字摘要和表格提供非颜色编码。
- 自动化通过：城市 Top N 成功结果在下一次城市请求加载或失败后均保留，并明确标为“上一次成功查询”；切换至其他板块后旧城市地图隐藏；用户可选择已登记的“城市 Top N”能力后查询。
- 运行时防护：加载器在使用资产前校验注册表和 GeoJSON 均为 21 个唯一城市、城市代码一一对应、边界全部为非空且坐标有限的 `MultiPolygon`；查询结果含未登记城市标签、重复城市或非法数值时拒绝绘图并给出恢复提示，绝不把它们静默画为“暂无数据”。
- 代码检查：窄屏使用城市列表作为默认可见内容，行政边界图置于可展开 `details` 中；桌面宽度显示边界图；`prefers-reduced-motion` 移除路径过渡效果。

### 浏览器人工验收

|检查项|状态|记录|
|-|-|-|
|`/data` 路由与能力目录失败降级|已运行|本地 Next.js `http://localhost:3000/data` 可打开；因本机未启动后端，页面显示“数据中心能力目录暂时无法读取，请稍后重试。”|
|360、390、768、1024、1280、1440px 成功地图视觉|未运行|前置条件缺失：本机无可用后端能力目录及 Top N 成功响应。|
|原生 200% 缩放成功地图|未运行|同上。|
|真实浏览器 Tab / Enter / Space 城市选择|未运行|同上；组件级自动化测试已覆盖列表选择和 SVG 键盘处理。|
|真实城市 Top N 成功响应与地图/表格一致性|未运行|同上；不得将自动化夹具结果描述为真实数据验收。|

### 2026-08-17 服务器只读数据能力复核

- 通过跳板机到业务服务器的本机回环 PostgreSQL 执行显式 `BEGIN READ ONLY` 会话，返回 `current_database()=Employ26`、`current_user=postgres`、`transaction_read_only=on`；没有执行 DDL、DML 或物化视图刷新。
- PostgreSQL 18 仅监听业务服务器 `127.0.0.1` / `::1:5432`；跳板机仅暴露 SSH 22，业务侧 8000、8010、8765 当时均未监听。因此不启动服务、不伪造 HTTP 成功响应，浏览器验收继续保持“未运行”。
- 数据库存在 `public.mv_dash_city_top`、`public.mv_dash_jobs_dist_city_top` 等城市相关物化视图。`mv_dash_city_top` 当前返回 15 个 Top N 原始城市文本行，含区县前缀（例如“深圳-南山区”），不是 21 市全量表。
- 已只读核对业务服务器工作树：`records-by-standard-city-top` 注册为 `top_n_partial`，来源为 `public.mv_dash_city_top`；服务端 `research_core` 调用 21 市确定性前缀映射，将“市-区县”等原始文本归并为标准地级市。该证据支持地图“未返回 = 灰色暂无数据、不等于 0”的边界，不支持声称所有 21 市均有数值覆盖。

### 2026-08-17 真实 API 城市查询复核

- 在项目既有、SYSTEM 主体的 `Employ26-v0.3-API` 计划任务中启动隔离 FastAPI；已确认监听仅为 `127.0.0.1:8010`，`/api/health` 返回 `ok`。未创建、编辑或删除计划任务，未开放任何公网端口。
- 真实 `POST /api/research/query` 请求使用已登记组合 `metric=recruitment_record_count`、`observation=work_city`；响应证据登记为 `records-by-standard-city-top`，返回 4 个标准城市点：`440300`（深圳）、`440100`（广州）、`441900`（东莞）、`440600`（佛山）。
- 响应城市映射质量：15 条源行已映射、0 条未映射、已映射值 4,973,063；`completeness=top_n_partial`、`quality_filter_applied=false`。因此真实数据验收结论为：4 市可着色，其余 17 市必须灰色“暂无数据”，不得显示为 0 或完整覆盖。
- **集成阻断（不在本轮授权范围内修复）：**服务器 OpenAPI 仅提供 `/api/research/*`，没有当前地图加载器所依赖的 `/api/data-center/capabilities` 与 `/api/data-center/query`。当前本地地图前端不能直接消费服务器的真实研究 API 响应；在未同步/部署兼容服务端代码或新增适配层前，真实浏览器地图验收继续为“未运行”。

### 2026-08-16 服务器只读核查

- 已通过用户提供的 SSH 访问方式完成只读检查；该主机当前未监听 `5432`、`8000`、`8010` 或 `8765`，且进程清单未发现 PostgreSQL、Python 或 Node 运行时。
- 因而该主机不能提供本任务所需的只读城市 Top N 成功响应。未尝试启动服务、修改服务配置、连接数据库、执行 SQL、刷新物化视图或进行任何部署。

### 约束复核

- 未修改数据库、未执行 DDL/DML、未刷新物化视图。
- 未部署、未推送、未执行 `git add` 或 `git commit`。
- 地图灰色状态只代表“当前数据源未返回”，不代表 0，也不代表城市不存在。

### 后续验收前置条件

1. 在允许的本机/隔离只读环境启动现有后端，并确保 `/api/data-center/capabilities`、`/api/research/registry` 与城市 Top N 查询可用。
2. 依次在 360、390、768、1024、1280、1440px 和原生 200% 缩放下运行城市 Top N 查询。
3. 核对 21 市边界/列表、灰色说明、图例、表格、Tab/Enter/Space 和加载/失败保留旧结果。
4. 将实际浏览器证据回填本报告后，才可在 `PROJECT_ROADMAP.md` 中将广东地图任务标为完成。

### 2026-08-17 本地只读真实城市 Top N 联调与浏览器复验

#### 本地数据源与安全边界

- 本地 FastAPI 仅监听 `127.0.0.1:8010`；前端开发服务仅监听 `127.0.0.1:8765`，并以运行时 `DASHBOARD_API_ORIGIN=http://127.0.0.1:8010` 连接该本地 API。
- API 的数据库连接配置来自既有 `backend/db_config.py`：目标库为 `Employ26`，会话选项为 `-c default_transaction_read_only=on`。本次未编辑该配置；通过本机回环 SSH 转发访问数据库，未向远端部署、传输或应用代码。
- 实际查询使用已登记的 `jobs_records_by_standard_city_top` 能力。返回的 15 条原始 Top N 行经既有确定性城市映射归并为 4 个标准地级市：深圳市 `2,523,209`、广州市 `1,644,344`、东莞市 `423,701`、佛山市 `381,809`；其余 17 市显示“暂无数据（当前数据源未返回，不等于 0）”。
- 为保持前端的 21 市注册表契约，`backend/query_execution.py` 仅在该已登记城市 Top N 能力上复用既有 `normalize_guangdong_city` 归并区县前缀；未修改 SQL、数据库配置、数据库数据、物化视图或 API 契约之外的查询能力。未知城市标签仍保留并由前端拒绝绘制，绝不静默改画为灰色。

#### 自动化回归

|命令|结果|证据|
|-|-|-|
|`python -m unittest tests.test_data_center_router -v`|通过|4/4；包含区县前缀归并为标准地级市且同城合并的回归测试。|
|`npm run test:ui`|通过|16 个测试文件、43 项测试通过；新增桌面宽度下展开行政边界图的回归测试。|

#### 实际浏览器验收（本地 `127.0.0.1`）

|检查项|状态|实测结果|
|-|-|-|
|真实 Top N 查询与数据语义|通过|页面成功加载 4 市有数据、17 市暂无数据；城市列表、地图摘要和同数据表均与真实响应一致。|
|桌面地图视觉|通过|1280px 视口下 SVG 实测 `1222 × 733`，包含 21 条城市边界路径；修复前为 `0 × 0`。|
|多视口|通过|360、390、768、1024、1440px 均无横向溢出；360/390px 默认收起边界图而完整 21 市列表可见，768px 及以上自动展开边界图。|
|键盘选择|通过|在实际 SVG 城市控件按 Enter 后，深圳市 `aria-pressed=true`，并出现“当前选择：深圳市（当前查询有数据：2,523,209）”。|
|原生 200% 浏览器缩放|通过（人工定向复核）|自动化浏览器不暴露或不响应宿主浏览器缩放控制：4 次 Ctrl/+ 后 `innerWidth`、`devicePixelRatio` 未变化。已完成 640px 等效 CSS 视口检查（21 市列表、展开摘要、无横向溢出）；用户于 2026-08-17 确认原生 200% 浏览器缩放人工复核通过。|

#### 本轮浏览器缺陷修复

- 根因：原实现将桌面地图放进默认关闭的原生 `<details>`，即使 CSS 将子画布设为 `display:block`，浏览器仍按关闭的 disclosure 内容计算 SVG 高度为 0。
- 修复：客户端依据 `(min-width: 720px)` 同步 `details.open`；窄屏仍默认关闭、以城市列表为主。无 `matchMedia` 的测试环境安全降级为默认关闭。
- 路线图结论：真实数据、地图、多视口、键盘及原生 200% 缩放人工定向复核均已完成；满足路线图完成定义，可将广东地图任务移入“已完成”。

## 2026-08-17 — OBEY-004 最终缓存收敛

### 自动化验证

|命令|结果|证据|
|-|-|-|
|`backend\.venv\Scripts\python.exe -m unittest tests.test_cache_key_identities tests.test_data_center_router tests.test_query_cache tests.test_research_analysis_blocks_router -v`|通过|22/22；覆盖 jobs/detail 分隔符碰撞、公开查询单飞、分页身份、数据版本 miss、过期值降级、无过期值 503、LRU 淘汰、生产者错误不入缓存及冻结来源 correlation ID。|
|`backend\.venv\Scripts\python.exe -W ignore -m unittest discover -s tests -v`|通过|97/97，退出码 0，无失败或错误。|
|`backend\.venv\Scripts\python.exe -m compileall -q .`|通过|退出码 0，无语法编译诊断。|
|`git diff --check`|通过|退出码 0，无空白错误；Git 仅提示当前 Windows 工作树的 LF/CRLF 转换。|

### 覆盖边界

- jobs 分布/趋势与 detail 分页使用结构化 canonical identity，不再使用用户文本拼接作为缓存身份。
- `/api/data-center/query` 通过应用级数据版本缓存；同一身份只调用一次生产者，发布数据版本变更后会 miss。
- 缓存值不包含每次请求的 `correlation_id` 和 `frozen_source_id`；每个公开响应重新生成请求标识与不透明冻结来源。
- 交互配额饱和时，同版本同查询有过期值则返回过期值；无过期值则返回公开安全 503 `busy` 错误，不暴露缓存内部元数据。

### 本轮未执行

- 未连接或修改数据库，未引入 Redis。
- 未部署、未重启服务、未推送远端。
