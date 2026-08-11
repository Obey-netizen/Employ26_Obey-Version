# EmployDashboard 重设计文档中心

本目录用于记录重设计工作的依据、决策、实施和验证，确保每项修改可以追溯到设计目标、代码提交与验证结果。

## 文档结构

- `CHANGELOG.md`：按日期记录实际完成的设计与代码变更。
- `decisions/`：架构与产品决策记录（ADR），说明为什么这样设计。
- `verification/`：每个阶段的构建、测试和人工验收记录。
- `v0.3/`：已冻结的科研工作台产品、UX、UI、数据方法、实施和测试方案。
- `../design-reference/humanist-research-studio/`：2026-08-10 高保真交互原型，只作为正式实现的设计参考。

## v0.3 审查入口

1. [`v0.3/README.md`](./v0.3/README.md)
2. [`v0.3/00-项目治理/2026-08-08_Employ26项目目标与范围_v0.3.md`](./v0.3/00-项目治理/2026-08-08_Employ26项目目标与范围_v0.3.md)
3. [`v0.3/04-开发记录/2026-08-08_研究工作台实施计划_v0.3.md`](./v0.3/04-开发记录/2026-08-08_研究工作台实施计划_v0.3.md)
4. [`verification/2026-08-10_FORMAL-BASELINE-AUDIT.md`](./verification/2026-08-10_FORMAL-BASELINE-AUDIT.md)
5. [`verification/2026-08-10_PHASE-05-RESEARCH-QUERY.md`](./verification/2026-08-10_PHASE-05-RESEARCH-QUERY.md)
6. [`v0.3/04-开发记录/2026-08-10_界面文案现实语义规范记录_v0.3.md`](./v0.3/04-开发记录/2026-08-10_界面文案现实语义规范记录_v0.3.md)
7. [`verification/2026-08-10_COPY-CONTENT-DESIGN.md`](./verification/2026-08-10_COPY-CONTENT-DESIGN.md)
8. [`v0.3/04-开发记录/2026-08-10_新一轮设计实施交付说明_v0.3.md`](./v0.3/04-开发记录/2026-08-10_新一轮设计实施交付说明_v0.3.md)
9. [`verification/2026-08-10_DESIGN-IMPLEMENTATION-HANDOFF.md`](./verification/2026-08-10_DESIGN-IMPLEMENTATION-HANDOFF.md)
10. [`v0.3/04-开发记录/2026-08-11_全站界面文案整改实施记录_v0.3.md`](./v0.3/04-开发记录/2026-08-11_全站界面文案整改实施记录_v0.3.md)
11. [`verification/2026-08-11_COPY-CONTENT-IMPLEMENTATION.md`](./verification/2026-08-11_COPY-CONTENT-IMPLEMENTATION.md)
12. [`v0.3/04-开发记录/2026-08-11_当前进度与后续任务交付说明_v0.3.md`](./v0.3/04-开发记录/2026-08-11_当前进度与后续任务交付说明_v0.3.md)
13. [`verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md`](./verification/2026-08-11_PHASE-05-SERVER-REAL-DATA.md)
14. [`superpowers/specs/2026-08-11-server-test-environment-design.md`](./superpowers/specs/2026-08-11-server-test-environment-design.md)
15. [`superpowers/plans/2026-08-11-server-test-environment.md`](./superpowers/plans/2026-08-11-server-test-environment.md)
16. [`verification/2026-08-11_SERVER-TEST-RUNTIME.md`](./verification/2026-08-11_SERVER-TEST-RUNTIME.md)
17. [`superpowers/specs/2026-08-11 《Employ26 v0.3 公网原始 IP 持久化部署设计》-public-ip-deployment-design.md`](<./superpowers/specs/2026-08-11 《Employ26 v0.3 公网原始 IP 持久化部署设计》-public-ip-deployment-design.md>)
18. [`superpowers/plans/2026-08-11-public-ip-deployment.md`](./superpowers/plans/2026-08-11-public-ip-deployment.md)

## 追溯规则

1. 任何功能修改前，先建立对应决策或任务说明。
2. 一次提交只处理一个清晰主题，采用 Conventional Commits 格式。
3. 提交信息使用 `type(scope): summary`，例如 `feat(overview): redesign decision dashboard`。
4. 每阶段必须记录验证命令、结果、已知限制和后续事项。
5. 原生产目录 `D:\PythonProjects\EmployDashboard` 保持不动；开发只在 `EmployDashboard-redesign` 中进行。
