# EmployDashboard 重设计文档中心

本目录用于记录重设计工作的依据、决策、实施和验证，确保每项修改可以追溯到设计目标、代码提交与验证结果。

## 文档结构

- `CHANGELOG.md`：按日期记录实际完成的设计与代码变更。
- `decisions/`：架构与产品决策记录（ADR），说明为什么这样设计。
- `verification/`：每个阶段的构建、测试和人工验收记录。

## 追溯规则

1. 任何功能修改前，先建立对应决策或任务说明。
2. 一次提交只处理一个清晰主题，采用 Conventional Commits 格式。
3. 提交信息使用 `type(scope): summary`，例如 `feat(overview): redesign decision dashboard`。
4. 每阶段必须记录验证命令、结果、已知限制和后续事项。
5. 原生产目录 `D:\PythonProjects\EmployDashboard` 保持不动；开发只在 `EmployDashboard-redesign` 中进行。
