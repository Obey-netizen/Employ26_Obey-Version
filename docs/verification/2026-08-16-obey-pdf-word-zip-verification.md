# OBEY 冻结分析块 PDF、Word、ZIP 导出验证记录

> 验证日期：2026-08-16  
> 依赖：`reportlab==5.0.0`、`python-docx==1.2.0`、`pypdf==6.16.1`；ZIP 使用 Python 标准库。完整锁定清单见 `backend/requirements-obey-export.txt`。

## 共同边界

- 请求只允许 `research_id`、`block_id` 和格式白名单 `pdf`、`docx`、`zip`；浏览器不能提交导出行、查询、模板路径或文件名。
- 三种工件都由 FastAPI 服务端保存的冻结分析块生成，不包含相关 ID、SQL、数据库视图、服务端路径或浏览器数据。
- 下载统一遵循任务完成、未过期、再签发短期不透明授权 URL 的既有控制。
- 文本遇到公式前缀 `= + - @` 时以单引号转义；不是可执行公式。

## 自动化测试与解析

`backend/tests/test_export_documents.py` 以及 API 集成测试已通过，验证：

| 格式 | 解析/内容门槛 | 结果 |
| --- | --- | --- |
| PDF | 文件头 `%PDF-`，`pypdf.PdfReader` 可读取至少一页并提取冻结标题 | 通过 |
| Word `.docx` | `python-docx.Document` 可打开、含冻结标题和结构化表格 | 通过 |
| ZIP | `ZipFile` 可读取；条目严格为 `研究分析.csv`、`.xlsx`、`.pdf`、`.docx`、`导出说明.txt` | 通过 |
| API 下载 | `pdf`、`docx`、`zip` 均由任务授权后返回正确 MIME、文件名和可解析内容 | 通过 |

ZIP 不接受任意文件名或层级；清单为扁平白名单，不含缓存、日志、配置、任务状态或路径信息。

## 实际打开与视觉检查

- PDF 由 Poppler 栅格化为 PNG 并逐页检查：中文标题、导出边界、表头和数据无缺字、重叠或裁切。
- DOCX 因本机未安装可供标准无头工具调用的 LibreOffice，改以 Microsoft Word **只读**打开；Word 报告 `PARAGRAPHS=17`、`TABLES=1`，并导出 QA PDF 后逐页栅格化检查。标题、中文、正文与表格均正常，无重叠或裁切。
- 验证工件均位于 `backend/.test-space/document-open-verification/`，仅用于本地 QA；未连接远程系统、未部署，也未修改用户文档。

## 当前限制

这份记录证明本地同步冻结块导出的格式质量，不证明导出任务已具备跨进程持久化、后台队列、对象存储或预发 HTTPS 性能/安全证据。对应的待授权架构见 `docs/superpowers/specs/2026-08-16-obey-export-job-persistence-background-design.md`。
