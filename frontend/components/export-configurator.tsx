import { AlertTriangle, FileClock } from "lucide-react";
import Link from "next/link";

export function ExportConfigurator() {
  return <section className="export-configurator" aria-labelledby="export-format-title">
    <div className="export-options">
      <div>
        <p className="section-index">已验证导出</p>
        <h2 id="export-format-title">当前可下载格式：冻结分析块 CSV 与 XLSX</h2>
        <p>两种格式都仅从 FastAPI 已冻结的分析块生成。CSV 使用 UTF-8 BOM 与公式前缀转义；XLSX 包含研究说明、分析块索引和可筛选的冻结结果表。</p>
        <p>请打开具体研究工作区，在“服务端保存的查询结果”中创建导出任务；任务完成后需单独获取短期下载授权。</p>
      </div>
      <div className="export-warning" role="note">
        <AlertTriangle aria-hidden="true" />
        <p>PDF、Word、ZIP 与 Markdown 尚未完成生成、解析和打开验证，因此不会显示为可用导出格式或创建任务按钮。</p>
      </div>
    </div>
    <aside className="export-preview">
      <FileClock aria-hidden="true" />
      <p className="section-index">导出范围</p>
      <h2>服务端冻结来源优先</h2>
      <dl>
        <div><dt>来源</dt><dd>成功查询后保存的分析块</dd></div>
        <div><dt>文件格式</dt><dd>CSV（UTF-8 BOM）或 XLSX（研究说明、索引和冻结结果表）</dd></div>
        <div><dt>可编辑内容</dt><dd>标题与人工说明，不修改冻结数据</dd></div>
      </dl>
      <Link className="button button-secondary" href="/research">打开研究库并选择分析块</Link>
    </aside>
  </section>;
}
