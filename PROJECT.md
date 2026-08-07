# Employ26 招聘数据可视化仪表盘 — 项目文档

> 广东省招聘数据 NLP 分析仪表盘。本文档覆盖：数据库管理、项目架构、服务器部署、接入其他数据库。

---

## 一、项目概览

| 项 | 说明 |
|---|---|
| 项目根目录 | `D:\PythonProjects\EmployDashboard` |
| 后端 | Python / FastAPI / SQLAlchemy / psycopg3，端口 8000 |
| 前端 | Next.js 16 / React 19 / SWR / Recharts / Tailwind v4，端口 8765 |
| 数据库 | PostgreSQL 18（数据目录 `D:\pgdata`），库名 `Employ26` |
| 数据规模 | 招聘岗位 1052 万条，技能抽取 1009 万条，专业匹配 1052 万条 |

### 整体架构

```
浏览器 ──> :8765 Next.js 前端（只读 /api JSON）
              │  next.config.mjs rewrites 同源代理
              ▼
          :8000 FastAPI 后端（Router → Service → queries → DB）
              │  TTLCache(30天) 进程内缓存
              ▼
          :5432 PostgreSQL Employ26
              ├── public.*      核心业务表 + 物化视图
              ├── test.*        专业匹配中间结果
              └── annotations.* 人工标注
```

**关键设计**：
- 前端不含任何数据库连接信息，只通过 `/api/*` 同源代理消费后端 JSON。
- 查询层（`backend/queries/`）SQL 全部只读 SELECT，聚合结果走 TTLCache（30 天 TTL，数据静态）。
- 千万级聚合全部预计算为物化视图，首屏毫秒级返回。

---

## 二、数据库管理

### 2.1 连接配置

后端数据库连接由 `backend/database.yaml` + `backend/db_config.py` 管理，优先级：

```
环境变量 > database.yaml > 代码默认值
```

`database.yaml` 核心段：

```yaml
database:
  host: localhost
  port: 5432
  dbname: Employ26
  user: postgres
  password: ""
  schema: public
```

对应环境变量（覆盖 yaml）：

| 环境变量 | 覆盖项 |
|---|---|
| `EMPLOYDATA_PG_HOST` | host |
| `EMPLOYDATA_PG_PORT` | port |
| `EMPLOYDATA_PG_DBNAME` | dbname |
| `EMPLOYDATA_PG_USER` | user |
| `EMPLOYDATA_PG_PASSWORD` | password |

连接串由 `db_config.py` 的 `pg_sqlalchemy_url()` 生成：
`postgresql+psycopg://{user}:{pwd}@{host}:{port}/{dbname}`

### 2.2 启动 / 停止

PostgreSQL 18 安装于 `D:\PostgreSQL\18\pgsql`，数据目录 `D:\pgdata`。

**启动**（bin 目录下执行）：
```
D:\PostgreSQL\18\pgsql\bin\pg_ctl -D D:\pgdata -l D:\pgdata\server.log start
```

**停止**：
```
D:\PostgreSQL\18\pgsql\bin\pg_ctl -D D:\pgdata stop
```

**验证**：
```
psql -h localhost -U postgres -d Employ26 -c "SELECT 1;"
```

> ⚠️ PG 进程不会随开机自启，且可能因异常退出。若后端查询超时，先检查 `netstat -ano | grep :5432` 是否在监听。

### 2.3 Schema 结构

| Schema | 内容 | 主要表 |
|---|---|---|
| `public` | 核心业务表 + 全部物化视图 | `recruitment_jobs_normalized`(1052万)、`occupation_detail_matches`、`skill_extraction_v3_results`(1009万)、`labeling_result_combined`(1052万)、`occ_dict_unified`、`job_description_parsed` |
| `test` | 专业匹配中间结果 | `job_major_regex_match_full_v1`、`job_major_bge_fallback_full_v1`、`major_dict_undergraduate`(875专业) |
| `annotations` | 人工标注 | `v_label_studio_task_annotations_v2`(1.9万)、`label_studio_tasks_v2`、`label_studio_annotations_v2` |

### 2.4 物化视图（性能核心）

所有页面聚合查询读取物化视图（`mv_dash_*`，约 40 张），避免对千万级表实时聚合。按页分布：

| 页面 | 物化视图前缀 |
|---|---|
| 总览 | `mv_dash_total_jobs / parsed_count / match_count / trends / platform_dist / city_top / occ_major / hard_top / soft_dimension` |
| 招聘分析 | `mv_dash_jobs_dist_*`（分布）+ `mv_dash_jobs_*`（筛选选项） |
| 职业匹配 | `mv_dash_occ_*` |
| 技能 | `mv_dash_hard_*` / `mv_dash_soft_*` |
| 专业 | `mv_dash_major_*` |
| 标注 | `mv_dash_annot_choice` |
| 趋势 | `mv_dash_trend_{major,edu,occ}_{yearly,quarterly,monthly}` |

**刷新物化视图**（数据变更后）：
```sql
REFRESH MATERIALIZED VIEW public.mv_dash_total_jobs;
-- 或批量：见 scripts/refresh-skill-mvs.sql、scripts/create-skill-mvs.sql
```

> ⚠️ 数据静态时无需刷新。刷新操作会锁表且耗时较长，勿在高峰期执行。

### 2.5 关键索引

查询层依赖以下索引（已建）：
- `recruitment_jobs_normalized.publish_date DESC NULLS LAST`（明细页默认排序）
- `source_platform` / `work_city` / `company_industry_raw`（筛选列）
- `occupation_detail_matches.recruitment_record_id`（1:1 关联）
- `skill_extraction_v3_results.recruitment_record_id`（唯一，1:1 关联）

### 2.6 只读约定与安全

- `backend/db.py` 的 `fetch_rows()` 只执行 SELECT，后端全量只读。
- 用户输入一律走 SQLAlchemy bind 参数，排序字段走白名单，杜绝注入。
- 前端不含任何数据库凭证（已核查）。

---

## 三、项目架构

### 3.1 目录结构

```
EmployDashboard/
├── backend/                    # FastAPI 后端
│   ├── app.py                  # 应用装配：路由注册 + 依赖注入 + 启动预热
│   ├── run.py                  # 入口（sys.path 处理 + uvicorn）
│   ├── db.py                   # SQLAlchemy engine + fetch_rows / explain
│   ├── db_config.py            # PG 连接配置（env > yaml > 默认）
│   ├── config.py               # 后端运行配置（host/port/TTL/prewarm）
│   ├── cache.py                # TTLCache（单飞去重，30 天）
│   ├── database.yaml           # 数据库连接 + 表引用 + 模型路径
│   ├── queries/                # SQL 口径层（每页一个 *_sql.py）
│   ├── schemas/                # Pydantic 响应模型
│   ├── routers/                # API 路由（每页一个）
│   └── service*.py             # 业务服务（串联 queries + cache）
├── frontend/                   # Next.js 前端
│   ├── app/                    # 页面路由（/  /jobs /occupations ... /docs）
│   ├── components/             # 图表 + 布局组件（*charts.tsx）
│   ├── lib/api.ts              # 类型 + fetcher
│   └── lib/docs.ts             # 设计文档数据
├── scripts/                    # 部署脚本
│   ├── start-backend.ps1       # 分离启动后端（写 PID）
│   ├── start-frontend.ps1      # 分离启动前端
│   ├── run-backend.bat         # 前端进程启动后端
│   ├── warm-cache.bat          # 缓存预热
│   └── create-*.sql            # 物化视图 DDL
└── logs/                       # api.log / web.log
```

### 3.2 分层数据流

每个页面遵循五层结构：

```
前端页面 (SWR)
   │  /api/{page}/*  GET
   ▼
routers/{page}.py       FastAPI 路由 + 依赖注入
   ▼
service_{page}.py       TTLCache 缓存包裹（固定 key 或筛选感知 key）
   ▼
queries/{page}_sql.py   SQL 常量 + 并行 fetch（ThreadPoolExecutor）
   ▼
db.fetch_rows()         SQLAlchemy → 物化视图 / 原始表
```

**缓存策略**：
- 无筛选页面（总览/职业/技能/专业/标注/趋势）固定 key，30 天 TTL。
- 筛选页面（招聘/明细）筛选组合感知 key，TTL 30 天。
- 前端 SWR 全局关闭 focus/reconnect 重取，10 分钟 dedup。

### 3.3 前端页面清单

| 路由 | 页面 | 数据端点 |
|---|---|---|
| `/` | 总览仪表盘 | `/api/overview/*` |
| `/jobs` | 招聘数据分析 | `/api/jobs/*` |
| `/occupations` | 职业匹配分析 | `/api/occupations/*` |
| `/skills` | 技能需求分析 | `/api/skills/*` |
| `/major` | 专业需求分析 | `/api/major/*` |
| `/annotations` | 标注分析 | `/api/annotations/*` |
| `/trends` | 趋势变化分析 | `/api/trends/*` |
| `/detail` | 数据明细查询 | `/api/detail/*` |
| `/dictionary` | 数据字典 | `/api/dictionary` |
| `/docs` | 设计文档 | 静态数据 |

### 3.4 报告导出

每个页面 Hero 右上角"导出报告"按钮：后端 `/api/report/{page}?fmt=pdf|md` 从缓存数据生成 Markdown/PDF。PDF 用 fpdf2（纯 Python，无系统依赖），中文字体读 `C:\Windows\Fonts\msyh.ttc`。

---

## 四、服务器部署

### 4.1 本地 / 内网部署

**依赖**：
- Python 3.13（`D:\Conda\python.exe`）
- Node.js 24（`node`）
- PostgreSQL 18

**首次安装**：
```
# 后端
cd backend && D:\Conda\python.exe -m pip install -r requirements.txt
# 前端
cd frontend && npm install
```

### 4.2 启动服务

**方式一：分离进程（推荐，SSH 断开不退出）**
```
powershell -File scripts\start-backend.ps1     # 后端 :8000，PID 写 logs\api.pid
powershell -File scripts\start-frontend.ps1    # 前端 :8765，PID 写 logs\web.pid
```

**方式二：持久化（Windows 计划任务，开机自启 + 崩溃重启）**

参照 frpc 的 `Frpc*` 计划任务模式，为后端/前端各建 ONSTART 任务：
```
schtasks /create /tn "DashboardBackend" /tr "powershell -File D:\PythonProjects\EmployDashboard\scripts\start-backend.ps1" /sc ONSTART /ru SYSTEM /rl HIGHEST /f
```

**停止**：
```
taskkill /F /PID (Get-Content logs\api.pid)
taskkill /F /PID (Get-Content logs\web.pid)
```

### 4.3 缓存预热

`scripts\warm-cache.bat` 依次请求全部页面 API，让 30 天 TTLCache 提前热好。可设每日凌晨计划任务。

### 4.4 内网穿透

FRP 已配置，前端 8765 通过服务器对外：
- `207.56.2.71:8765`（`C:\frp\frpc-207.56.2.71.toml`，计划任务 `Frpc207.56.2.71`）

### 4.5 故障排查

| 症状 | 检查项 |
|---|---|
| 页面加载 30s 超时 | `netstat -ano \| grep :5432` PG 是否运行；`logs\api.log` 错误 |
| 前端能开但数据空 | 后端 :8000 是否运行（`curl 127.0.0.1:8000/api/health`） |
| 外网打不开 | `netstat \| grep :7000` 各 frpc 连接；`tasklist \| grep frpc` |
| 缓存不生效 | 确认后端未重启（重启清空进程内缓存），跑 warm-cache.bat |

---

## 五、接入另一个数据库

### 5.1 仅换连接（同结构数据库）

只需改 `backend/database.yaml` 的 `database:` 段（或设环境变量）：

```yaml
database:
  host: 新主机
  port: 5432
  dbname: 新库名
  user: 新用户
  password: 新密码
```

或一次性环境变量：
```
set EMPLOYDATA_PG_HOST=xxx
set EMPLOYDATA_PG_DBNAME=xxx
set EMPLOYDATA_PG_PASSWORD=xxx
```
改完重启后端即可。**前提**：新库有同名 schema + 同名表 + 同名物化视图。

### 5.2 结构不同的库

若新库 schema/表名不同，需同步修改 `backend/queries/*.sql.py` 中硬编码的表名。当前 SQL 引用的全部表（按 schema）：

| Schema | 引用的表 |
|---|---|
| `public` | `recruitment_jobs_normalized`、`occupation_detail_matches`、`skill_extraction_v3_results`、`labeling_result_combined`、`occ_dict_unified`、`job_description_parsed` |
| `test` | `job_major_regex_match_full_v1`、`major_dict_undergraduate` |
| `annotations` | `v_label_studio_task_annotations_v2` |

物化视图 `mv_dash_*`（约 40 张）为仪表盘专属，新库需用 `scripts/create-*.sql` 重新创建（可删除 `mv_dash_` 前缀时保留后段名）。

### 5.3 接入步骤清单（推荐顺序）

1. **确认表结构** — 新库是否已有同名表？字段是否一致？
2. **建物化视图** — 在目标库执行 `scripts/create-skill-mvs.sql`、`create-occ-jobs-mvs.sql`，以及趋势/专业页的 MV DDL（见各 queries 文件引用的表名）。
3. **改连接配置** — 更新 `database.yaml` 或环境变量。
4. **建索引** — 按 2.5 节为 `publish_date`、`source_platform`、`work_city`、`company_industry_raw` 建索引。
5. **重启 + 预热** — 重启后端，跑 `warm-cache.bat`。
6. **验证** — 逐页检查 API 响应，确认 KPI 数值与目标库一致。

> ⚠️ 接入前建议先在目标库 `EXPLAIN` 校验 `backend/queries/` 中每条 SQL 是否可解析，避免运行时才发现表名/字段缺失。
