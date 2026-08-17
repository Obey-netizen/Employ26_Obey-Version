"use client";

import { useEffect, useState } from "react";
import type { AnalysisBlock } from "../lib/analysis-block";
import { ExportJobList, type ExportJobSummary } from "./export-job-list";

type ResearchAnalysisBlocksProps = {
  researchId: string;
  initialItems?: AnalysisBlock[];
  request?: typeof fetch;
};

function blockPath(researchId: string, blockId?: string): string {
  const root = `/api/research/${encodeURIComponent(researchId)}/blocks`;
  return blockId ? `${root}/${encodeURIComponent(blockId)}` : root;
}

export function ResearchAnalysisBlocks({ researchId, initialItems, request = fetch }: ResearchAnalysisBlocksProps) {
  const [items, setItems] = useState<AnalysisBlock[]>(initialItems ?? []);
  const [loading, setLoading] = useState(initialItems === undefined);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<AnalysisBlock | null>(null);
  const [title, setTitle] = useState("");
  const [userNote, setUserNote] = useState("");
  const [exportJobs, setExportJobs] = useState<ExportJobSummary[]>([]);
  const [exportingBlockId, setExportingBlockId] = useState("");
  const [downloadUrls, setDownloadUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initialItems !== undefined) return;
    void request(blockPath(researchId))
      .then(async (response) => response.ok ? response.json() as Promise<{ items?: AnalysisBlock[] }> : Promise.reject(new Error("blocks unavailable")))
      .then((payload) => setItems(Array.isArray(payload.items) ? payload.items : []))
      .catch(() => setError("服务端分析块暂时无法读取，当前研究定义不受影响。"))
      .finally(() => setLoading(false));
  }, [initialItems, request, researchId]);

  function beginEdit(block: AnalysisBlock) {
    setEditing(block);
    setTitle(block.title);
    setUserNote(block.userNote);
    setError("");
  }

  async function save() {
    if (!editing) return;
    setError("");
    const response = await request(blockPath(researchId, editing.id), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, user_note: userNote, revision: editing.revision }),
    });
    const payload = await response.json().catch(() => null) as AnalysisBlock | { current?: AnalysisBlock } | null;
    if (response.status === 409 && payload && "current" in payload && payload.current) {
      setItems((current) => current.map((item) => item.id === editing.id ? payload.current! : item));
      setEditing(payload.current);
      setTitle(payload.current.title);
      setUserNote(payload.current.userNote);
      setError("该分析块已被其他操作更新；已载入最新版本，请确认后再次保存。");
      return;
    }
    if (!response.ok || !payload || "current" in payload) {
      setError("分析块未保存，服务端冻结结果没有改变。请重试。");
      return;
    }
    const updated = payload as AnalysisBlock;
    setItems((current) => current.map((item) => item.id === updated.id ? updated : item));
    setEditing(null);
  }

  async function remove(block: AnalysisBlock) {
    setError("");
    const response = await request(blockPath(researchId, block.id), { method: "DELETE" });
    const payload = await response.json().catch(() => null) as { items?: AnalysisBlock[] } | null;
    if (!response.ok || !payload || !Array.isArray(payload.items)) {
      setError("分析块未删除，服务端冻结结果仍保留。请重试。");
      return;
    }
    setItems(payload.items);
    if (editing?.id === block.id) setEditing(null);
  }

  async function createExportJob(block: AnalysisBlock, format: "csv" | "xlsx" | "pdf" | "docx" | "zip") {
    setError("");
    setExportingBlockId(block.id);
    try {
      const response = await request("/api/exports/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ research_id: researchId, block_id: block.id, format }),
      });
      const payload = await response.json().catch(() => null) as ExportJobSummary | null;
      if (!response.ok || !payload) throw new Error("export unavailable");
      setExportJobs((current) => [payload, ...current.filter((job) => job.id !== payload.id)]);
    } catch {
      setError(`${format.toUpperCase()} 导出任务未创建，冻结分析块没有改变。请重试。`);
    } finally {
      setExportingBlockId("");
    }
  }

  async function requestDownload(job: ExportJobSummary) {
    setError("");
    try {
      const response = await request(`/api/exports/jobs/${encodeURIComponent(job.id)}/download-authorization`, { method: "POST" });
      const payload = await response.json().catch(() => null) as { download_url?: string } | null;
      if (!response.ok || !payload?.download_url) throw new Error("download authorization unavailable");
      setDownloadUrls((current) => ({ ...current, [job.id]: payload.download_url! }));
    } catch {
      setError("下载授权未获取，导出文件仍保留在服务端。请重试。");
    }
  }

  return <section className="research-analysis-blocks" aria-labelledby="analysis-blocks-title">
    <p className="section-index">冻结分析块</p>
    <h2 id="analysis-blocks-title">服务端保存的查询结果</h2>
    <p className="panel-note">分析块引用 FastAPI 已冻结的查询结果；编辑仅修改标题和人工说明，不会改写原始查询数据。</p>
    {loading ? <p role="status">正在读取服务端冻结分析块…</p> : null}
    {error ? <p role="alert">{error}</p> : null}
    {!loading && !items.length ? <p>当前研究尚未保存服务端冻结分析块。</p> : null}
    <ul>
      {items.map((block) => <li key={block.id}>
        <strong>{block.title}</strong>
        <span>{block.tableReference.rows.length} 行冻结表格结果 · 修订 {block.revision}</span>
        {block.userNote ? <p>{block.userNote}</p> : null}
        <a href={`${blockPath(researchId, block.id)}/export.csv`} download aria-label={`下载 CSV：${block.title}`}>下载 CSV</a>
        <button type="button" onClick={() => void createExportJob(block, "csv")} disabled={exportingBlockId === block.id}>
          {exportingBlockId === block.id ? "正在创建 CSV 导出任务" : "创建 CSV 导出任务"}
        </button>
        <button type="button" onClick={() => void createExportJob(block, "xlsx")} disabled={exportingBlockId === block.id}>
          {exportingBlockId === block.id ? "正在创建 XLSX 导出任务" : "创建 XLSX 导出任务"}
        </button>
        <button type="button" onClick={() => void createExportJob(block, "pdf")} disabled={exportingBlockId === block.id}>
          {exportingBlockId === block.id ? "正在创建 PDF 导出任务" : "创建 PDF 导出任务"}
        </button>
        <button type="button" onClick={() => void createExportJob(block, "docx")} disabled={exportingBlockId === block.id}>
          {exportingBlockId === block.id ? "正在创建 Word 导出任务" : "创建 Word 导出任务"}
        </button>
        <button type="button" onClick={() => void createExportJob(block, "zip")} disabled={exportingBlockId === block.id}>
          {exportingBlockId === block.id ? "正在创建 ZIP 导出任务" : "创建 ZIP 导出任务"}
        </button>
        <button type="button" onClick={() => beginEdit(block)} aria-label={`编辑分析块：${block.title}`}>编辑</button>
        <button type="button" onClick={() => void remove(block)} aria-label={`删除分析块：${block.title}`}>删除</button>
      </li>)}
    </ul>
    {exportJobs.length ? <ExportJobList jobs={exportJobs} downloadUrls={downloadUrls} onRequestDownload={(job) => void requestDownload(job)} /> : null}
    {editing ? <section aria-label="编辑分析块">
      <label>分析块标题<input aria-label="分析块标题" value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      <label>人工说明<textarea aria-label="人工说明" value={userNote} onChange={(event) => setUserNote(event.target.value)} /></label>
      <button type="button" onClick={() => void save()}>保存分析块</button>
      <button type="button" onClick={() => setEditing(null)}>取消编辑</button>
    </section> : null}
  </section>;
}
