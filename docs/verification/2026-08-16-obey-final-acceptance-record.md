# OBEY Version Update 最终验收记录（本地实现阶段）

> 记录日期：2026-08-16  
> 验收结论：**本地实现与格式质量门槛通过；远程采证和持久化后台实施待授权，故不可签发生产验收。**

## 1. 本次验收范围

- FastAPI 服务器端冻结研究分析块的 CSV、XLSX、PDF、DOCX、ZIP 导出；
- 导出任务状态、短期不透明下载授权、格式白名单和冻结数据边界；
- PDF/DOCX/ZIP 的测试驱动实现、解析和实际打开/视觉检查；
- 前端创建五格式任务、完成后单独获取下载授权；
- 本地后端/前端回归、类型、Lint、构建和依赖一致性。

未在本次范围内：生产部署、Git 提交/合并/推送、数据库迁移、消息队列、Worker、对象存储、远程 HTTPS 请求、负载施压或真实数据发布。

## 2. 验收结果

| 验收项 | 结果 | 证据 |
| --- | --- | --- |
| 冻结输入边界 | 通过 | API 只接收研究 ID、块 ID、格式；测试覆盖不存在块拒绝、授权后下载 |
| CSV/XLSX | 通过 | XLSX 解析、Excel 只读打开；见 `2026-08-16-obey-xlsx-verification.md` |
| PDF | 通过 | `pypdf` 解析、Poppler 页面栅格化并人工检查 |
| Word/DOCX | 通过 | `python-docx` 解析、Microsoft Word 只读打开、导出 QA PDF 并逐页检查 |
| ZIP | 通过 | `ZipFile` 解析、扁平白名单条目、内含 CSV/XLSX/PDF/DOCX/说明 |
| 前端交互 | 通过 | PDF、Word、ZIP 与 CSV/XLSX 均走同一服务端任务和授权下载路径 |
| 后端自动化 | 通过 | `python -m unittest discover -s tests -p "test_*.py"`：81 项通过 |
| 前端自动化 | 通过 | UI 28 项、URL 7 项、部署文案 2 项全部通过 |
| 工程检查 | 通过 | TypeScript、ESLint、Next 生产构建、`pip check`、`git diff --check` 均通过 |

## 3. 关键质量与安全证据

- PDF 使用本机中文字体，视觉检查确认没有缺字、裁切或重叠。
- DOCX 的标准 LibreOffice 无头渲染器在本机不可用（未安装 `soffice`）；替代证据为 Word 只读实际打开，结果 `PARAGRAPHS=17`、`TABLES=1`，且导出后的 QA PDF 页面清晰。
- 公式前缀 `= + - @` 在 XLSX、PDF、DOCX、ZIP 内的文本均以单引号转义。
- PDF/DOCX/ZIP 不写出 `correlationId`、SQL、数据库视图、内部研究 ID、服务器路径或浏览器行数据。
- 下载链接不含块 ID，只在任务已完成且获得短期授权后生成。

## 4. 待授权阻断项

| 阻断项 | 为什么未执行 | 需要的明确授权 |
| --- | --- | --- |
| 导出任务持久化/后台执行 | 会创建或变更数据库、队列、Worker、对象存储及清理任务 | 批准技术选型、目标位置、保留期、迁移/回滚窗口；见 `2026-08-16-obey-export-job-persistence-background-design.md` |
| HTTPS 安全与性能采证 | 没有提供/授权只读 HTTPS 测试或预发 URL、速率、时间窗和测试身份 | 提供 URL、允许 GET 范围、速率/并发上限、时间窗与负责人 |
| 完整远程 E2E | 以上两项未具备，不能验证跨进程恢复、对象存储、TLS、安全头、真实网络性能 | 先完成预发授权与采证，再更新本记录为“远程验收通过/失败” |
| Git / 发布动作 | 用户明确要求必须另行明确提出 | 仅在收到“提交”“合并”“推送”或“部署”的明确指令后执行 |

## 5. 建议的签收顺序

1. 审查并授权持久化/后台设计；
2. 提供只读 HTTPS 预发目标和测试边界；
3. 运行 `deploy/windows/tests/Invoke-ObeyLoadEvidence.ps1` 的受控采证与远程 E2E；
4. 将采证结果补入本记录，处理发现项；
5. 在得到单独 Git/发布指令后，才进行相应操作。
