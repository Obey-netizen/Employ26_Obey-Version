# Employ26 v0.3 正式基线与数据库只读核查

> 核查日期：2026-08-10（Asia/Shanghai）  
> 状态：阶段 0 完成；尚未执行数据库写入、部署、推送或主分支合并。

## 1. 代码基线

| 项目 | 实测结果 |
|---|---|
| 正式候选仓库 | `D:\PythonProjects\EmployDashboard-redesign` |
| 干净基线 | `382d05690acd7d6b8eb9a39542f53a6654d4311b` |
| 基线说明 | `docs: establish redesign traceability` |
| 原候选工作区 | `feat/redesign-foundation`，存在 3 个已有暂存文件 |
| 新隔离目录 | `D:\PythonProjects\EmployDashboard-research-workbench-v0.3` |
| 新隔离分支 | `feat/research-workbench-v1` |
| 远程配置 | 原候选仓库没有 Git remote |

已有暂存文件为 `frontend/app/layout.tsx`、`frontend/app/page.tsx`、`frontend/components/kpi-cards.tsx`。它们没有迁入新隔离基线，也没有被清理、提交或覆盖。

`D:\PythonProjects\Employ26` 存在大量用户修改、删除和未跟踪文件，本次未对其执行 reset、checkout、clean、stash、commit、分支切换或文件修改。

## 2. 实测运行栈

| 项目 | 实测结果 |
|---|---|
| Next.js | `16.2.9` |
| React / React DOM | `19.2.4` |
| TypeScript | `^5` |
| Tailwind CSS | `^4` |
| SWR | `^2.4.2` |
| Recharts | `^3.9.0` |
| PostgreSQL | `18.4`，64 位 Windows 构建 |
| 现有 API | Python 进程监听 `127.0.0.1:8000` |
| 现有 PostgreSQL | 监听 `127.0.0.1:5432` 与 `::1:5432` |
| 现有前端 | 本轮未发现 Node 监听进程 |

## 3. 数据库角色映射

本轮使用现有配置加载器连接 PostgreSQL，只执行 `SELECT`、`SHOW` 和显式只读事务。未输出完整连接 URL 或密码。

| 数据库 | 大小 | 普通/分区表 | 物化视图 | `mv_dash_*` | 结构判断 |
|---|---:|---:|---:|---:|---|
| `eps` | 约 1.54 TB | 1,179 | 0 | 0 | 上游原始/处理数据仓库 |
| `Employ26` | 约 180 GB | 66 | 54 | 54 | Dashboard 分析副本/聚合库 |
| `postgres` | 约 8 MB | — | — | — | PostgreSQL 维护库 |

映射结论来自数据库体量、关系数量、`mv_dash_*` 结构和现有 Dashboard 配置的共同证据。新站只允许连接 `Employ26`；禁止对 `eps` 执行任何写入、迁移或物化视图刷新。

当前 `Employ26` 配置使用 `postgres` 账户且 `transaction_read_only=off`。这不满足新站最小权限要求。进入研究对象持久化前，必须创建或确认专用非超级用户，并把新站配置限制为 `Employ26`。在此之前，数据库集成只能执行显式只读事务。

## 4. 结构事实差异

- 文档此前称“约 40 张 `mv_dash_*`”，实测为 54 张。
- 文档此前称 PostgreSQL 18，实测精确版本为 18.4。
- `eps` 不含 Dashboard 物化视图，不能直接替代 `Employ26` 供现有 API 使用。
- 现有启动脚本硬编码旧目录与端口 `8000` / `8765`，新站必须使用独立目录、独立端口和独立日志。
- 现有前端未在本轮盘点时运行；不能把历史外网地址视为当前可用测试站。

## 5. 安全边界

- 未读取或提交 `.env.local` 内容。
- 未输出 `database.yaml` 密码或完整连接 URL。
- 未执行 `CREATE`、`ALTER`、`DROP`、`TRUNCATE`、`INSERT`、`UPDATE`、`DELETE`、`REFRESH MATERIALIZED VIEW` 或迁移。
- 未停止或替换现有 API、数据库或网站服务。
- 未推送、合并或部署。

## 6. 下一阶段

1. 迁入 v0.3 文档与设计参考并完成文档验证。
2. 建立设计令牌、统一产品壳层和四段式 Landing。
3. 保留历史业务页为兼容参考，不在第一阶段覆盖式重写。
4. 在独立端口完成前后端构建与试运行。
5. 在任何研究数据写入前建立 `Employ26` 专用最小权限账户与服务端测试空间。
