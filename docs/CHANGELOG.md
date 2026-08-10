# 变更日志

## 2026-08-10 — Employ26 v0.3 正式实施启动

- 从干净提交 `382d056` 建立 `feat/research-workbench-v1` 隔离分支与 worktree。
- 迁入 19 份 v0.3 冻结文档、根级 `AGENTS.md` 和最新高保真设计参考。
- 完成服务器代码、进程、端口、PostgreSQL 版本和数据库结构的只读核查。
- 确认 `eps` 为上游数据仓库、`Employ26` 为 Dashboard 分析副本；禁止对 `eps` 写入。
- 记录现有 `postgres` 连接不满足最小权限要求，研究对象持久化前必须整改。

## 2026-08-07

### 基线与治理

- 从 `D:\PythonProjects\EmployDashboard` 创建独立工作副本 `D:\PythonProjects\EmployDashboard-redesign`。
- 复制时排除 `.next`、`node_modules`、运行日志、Python 缓存和 `.pyc` 文件。
- 初始化 Git `main` 分支，基线提交为 `1c10a8f`。
- 新增 Git 忽略规则和文档管理目录。
- 确定第一阶段边界：不改生产目录、不改数据库、不虚构缺失指标；先重构信息架构、视觉系统和决策总览。

### 待实施

- 重构全局导航与平台品牌表达。
- 升级总览页的信息层级、数据状态与决策入口。
- 建立统一颜色、间距、卡片和可访问性规范。
- 完成前端构建、静态检查与页面人工验收。
