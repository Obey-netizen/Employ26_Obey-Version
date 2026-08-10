# 阶段 5 验证：确定性研究查询、21 城映射与证据质量回溯

> 日期：2026-08-10
>
> 对应决策：DATA-001、DATA-002、DATA-003、DATA-004、NLP-001、METH-001、RES-001、UX-004、TEST-001
>
> 代码提交：`51e823a`、`a405f96`

## 已实施

- 新增服务端指标、变量和查询组合注册表；外部请求只能提交稳定 ID，不能提交表名、列名、排序或 SQL。
- 注册 4 个确定性指标、7 个研究变量和 12 个真实 `public.mv_dash_*` 查询组合。
- 新增 `/api/research/registry`、`POST /api/research/query` 与 `POST /api/research/samples`。
- 查询只读取注册表内的固定物化视图，并以 `public.mv_dash_total_jobs` 作为统一全量质量分母。
- 未注册组合返回 `422 unsupported_research_query`，不回退千万行实时扫描或任意 SQL。
- 研究工作区从服务端注册表读取变量；“应用变化并查询”执行真实查询，并在失败时保留旧结果。
- 旧结果的指标、时间、平台和质量层继续使用旧证据上下文；未应用的新定义不会提前污染旧结果元数据。
- 证据面板显示证据编号、来源视图、来源列、注册组合、适配器版本和城市映射版本。
- 证据编号包含本次返回聚合与分母的结果指纹；数据变化会产生新证据编号，避免同一查询定义掩盖结果漂移。
- 查询成功后把证据编号、来源视图、结果指纹和适配器版本写回 `Research.evidence`，后续快照可冻结该引用。
- 质量面板显示全量分母、当前返回值、未返回差额、覆盖类型、城市映射行数和全部已知限制。
- 平台、月份、标准城市和职业大类证据点支持最多 20 条有限样本回溯；技能和专业等尚未核验可逆规则的派生结果不开放样本按钮。

## 广东 21 城标准化映射

- 映射版本：`gd-prefecture-2026-08-10-v1`。
- 注册广东 21 个地级市名称及六位行政区划码。
- 采用确定性前缀规则：如“深圳-南山区”“广东省深圳市南山区”映射到深圳市；孤立“南山区”不猜测归属。
- 支持名称、带“市”后缀和拼音前缀；Unicode 使用 NFKC 归一化。
- 未识别文本合并为“未映射原始城市文本”，并持续保留原始标签、未映射行数和未映射值。
- 当前 `mv_dash_city_top` 只提供 Top N 原始文本，因此城市结果明确标记为 `top_n_partial`；这不是完整 21 城分布，也不是行政边界地图。

## 真实视图组合

首批注册来源包括：

- `public.mv_dash_trends`；
- `public.mv_dash_platform_dist`；
- `public.mv_dash_city_top`；
- `public.mv_dash_occ_major`；
- `public.mv_dash_hard_top`；
- `public.mv_dash_soft_dimension`；
- `public.mv_dash_major_name`；
- `public.mv_dash_hard_by_major`；
- `public.mv_dash_soft_by_major`；
- `public.mv_dash_occ_platform`；
- `public.mv_dash_trend_major_monthly`；
- `public.mv_dash_hard_by_city`。

表名、列名和排序均来自后端常量。用户值只在样本回溯中作为 SQLAlchemy bind 参数使用。

## 质量边界

- 当前物化视图没有 NLP 四质量层列；请求质量层进入证据上下文，但响应固定返回 `quality_filter_applied=false`。
- 当前没有“已通过完整性检查自然月”的正式登记；时间边界不能自动包装为可靠趋势。
- 当前注册视图不接受研究上下文中的日期、平台、其他筛选或比较设置；这些设置被记录但未改变聚合结果。
- 主画布在时间和平台元数据后直接标注“仅记录，未筛选”，不只把限制藏在质量面板。
- 技能标签允许一条招聘信息记录对应多个标签，指标单位使用“条次”，跨标签求和不能解释为招聘信息记录总数。
- 职业和专业属于派生匹配子集；未匹配部分只在全量分母差额中透明呈现，当前视图不能进一步拆分四质量层。

## 本地自动验证

执行：

```text
python -m unittest discover -s tests -v
```

结果：10 项通过，覆盖：

- 21 城代码与名称唯一；
- 名称、带“市”后缀、拼音和城市—区县变体映射；
- 孤立区县不猜测；
- 所有查询来源均为 `public.mv_dash_*`；
- 单变量与二维注册组合解析；
- 未知变量、注入式变量名和未注册组合被拒绝；
- 城市多原始标签合并、未映射保留与全量分母差额；
- 同一查询上下文证据编号和点编号稳定；
- 聚合数值变化时结果指纹与证据编号同步变化；
- 月份结果按时间顺序输出。

前端目标检查：

```text
node node_modules/typescript/bin/tsc --noEmit
node node_modules/eslint/bin/eslint.js components/research-workspace.tsx lib/api.ts lib/research.ts
```

结果：两条命令退出码均为 0。依赖恢复没有修改 `package.json` 或 `package-lock.json`。

其他本地检查：

- `python -m compileall -q backend`：通过；
- `git diff --check`：通过；
- 新增文件敏感模式扫描：未发现密码、令牌、连接 URL 或私钥；
- `database.yaml` 未读取、未修改、未输出。

## 本轮未重复执行

按用户明确要求，本轮没有重复：

- 当前数据页服务器同步；
- Next.js 构建；
- 当前数据页六个固定视口验收；
- 当前数据页浏览器控制台、图表和错误态复测。

这些结果仍以阶段 4 验证记录为准，不把本轮未执行项目重复写成通过。

## 尚未执行

- 服务器 FastAPI/Pydantic/SQLAlchemy 装配与 OpenAPI 校验；本机 Python 环境不含这些依赖。
- 对 12 个注册视图执行真实 PostgreSQL `EXPLAIN` 与列存在性核验。
- 真实调用三个新增 API，核对返回数值、查询耗时、缓存和错误协议。
- 用真实原始城市 Top N 验证标准化映射、未映射桶和样本回溯。
- 验证职业大类样本 CASE 与 `mv_dash_occ_major` 完全同口径。
- 前端研究工作区真实浏览器查询、旧结果保留、证据/质量/样本切换和错误态验收。
- 建立完整 21 城聚合物化视图或等价受控来源；当前 Top N 映射不能替代完整城市分布。
- 建立完整自然月、平台可比性和 NLP 四质量层可筛选数据源。

无密码只读 SSH 尝试在跳板处返回 `Permission denied` / `Connection closed by UNKNOWN port 65535`，未进入服务器、未修改远端状态。正式物化视图刷新版本仍未提供；结果指纹只能识别返回聚合漂移，不能替代数据快照版本。以上未执行项目不得写成通过。
