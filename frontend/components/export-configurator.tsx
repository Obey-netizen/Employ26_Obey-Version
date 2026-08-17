"use client";

import { useEffect, useState } from "react";
import type { AnalysisBlock } from "../lib/analysis-block";
import { ExportJobList, type ExportJobSummary } from "./export-job-list";

export type ExportFormat = "markdown" | "csv" | "pdf";

type ResearchOption = {
  id: string;
  name: string;
};

const formats: Array<{ value: ExportFormat; label: string }> = [
  { value: "markdown", label: "Markdown" },
  { value: "csv", label: "CSV" },
  { value: "pdf", label: "PDF" },
];

function isExportJob(value: unknown): value is ExportJobSummary {
  if (!value || typeof value !== "object") return false;
  const job = value as Partial<ExportJobSummary>;
  return typeof job.id === "string"
    && (job.format === "markdown" || job.format === "csv" || job.format === "pdf")
    && typeof job.stage === "string"
    && typeof job.created_at === "string"
    && typeof job.expires_at === "string";
}

export function ExportConfigurator() {
  const [research, setResearch] = useState<ResearchOption[]>([]);
  const [researchId, setResearchId] = useState("");
  const [blocks, setBlocks] = useState<AnalysisBlock[]>([]);
  const [blockId, setBlockId] = useState("");
  const [selectedFormats, setSelectedFormats] = useState<ExportFormat[]>([]);
  const [jobs, setJobs] = useState<ExportJobSummary[]>([]);
  const [downloadUrls, setDownloadUrls] = useState<Record<string, string>>({});
  const [loadingResearch, setLoadingResearch] = useState(true);
  const [loadingBlocks, setLoadingBlocks] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void fetch("/research-api/research")
      .then(async (response) => response.ok ? response.json() as Promise<{ items?: ResearchOption[] }> : Promise.reject(new Error("research unavailable")))
      .then((payload) => {
        if (active) setResearch(Array.isArray(payload.items) ? payload.items : []);
      })
      .catch(() => {
        if (active) setError("研究列表暂时无法读取，请稍后重试。");
      })
      .finally(() => {
        if (active) setLoadingResearch(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!researchId) return;
    let active = true;
    void fetch(`/api/research/${encodeURIComponent(researchId)}/blocks`)
      .then(async (response) => response.ok ? response.json() as Promise<{ items?: AnalysisBlock[] }> : Promise.reject(new Error("blocks unavailable")))
      .then((payload) => {
        if (active) setBlocks(Array.isArray(payload.items) ? payload.items : []);
      })
      .catch(() => {
        if (active) setError("服务端冻结分析块暂时无法读取，请稍后重试。");
      })
      .finally(() => {
        if (active) setLoadingBlocks(false);
      });
    return () => { active = false; };
  }, [researchId]);

  const selectedBlock = blocks.find((block) => block.id === blockId);
  const canSubmit = Boolean(researchId && blockId && selectedFormats.length) && !submitting;

  function chooseResearch(nextResearchId: string) {
    setResearchId(nextResearchId);
    setBlocks([]);
    setBlockId("");
    setLoadingBlocks(Boolean(nextResearchId));
    setError("");
  }

  function toggleFormat(format: ExportFormat) {
    setSelectedFormats((current) => current.includes(format)
      ? current.filter((item) => item !== format)
      : [...current, format]);
  }

  async function createJobs() {
    if (!canSubmit) return;
    setSubmitting(true);
    setError("");
    try {
      const results = await Promise.allSettled(selectedFormats.map(async (format) => {
        const response = await fetch("/api/exports/jobs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ research_id: researchId, block_id: blockId, format }),
        });
        const payload = await response.json().catch(() => null) as unknown;
        if (!response.ok || !isExportJob(payload)) throw new Error(format);
        return payload;
      }));
      const created = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
      if (created.length) {
        setJobs((current) => [...created, ...current.filter((job) => !created.some((item) => item.id === job.id))]);
      }
      const failedFormats = results.flatMap((result, index) => result.status === "rejected" ? [selectedFormats[index].toUpperCase()] : []);
      if (failedFormats.length) {
        setError(`${failedFormats.join("、")} 导出任务创建失败，冻结分析块没有改变。请重试。`);
      }
    } catch {
      setError("创建导出任务失败，冻结分析块没有改变。请重试。");
    } finally {
      setSubmitting(false);
    }
  }

  async function requestDownload(job: ExportJobSummary) {
    setError("");
    try {
      const response = await fetch(`/api/exports/jobs/${encodeURIComponent(job.id)}/download-authorization`, { method: "POST" });
      const payload = await response.json().catch(() => null) as { download_url?: string } | null;
      if (!response.ok || !payload?.download_url) throw new Error("download authorization unavailable");
      setDownloadUrls((current) => ({ ...current, [job.id]: payload.download_url! }));
    } catch {
      setError("下载授权未获取，导出文件仍保留在服务端。请重试。");
    }
  }

  return <section className="export-configurator" aria-labelledby="export-format-title">
    <div className="export-options">
      <div>
        <p className="section-index">导出配置</p>
        <h2 id="export-format-title">从服务端冻结分析块创建导出任务</h2>
        <p>选择来源研究和服务端冻结分析块后，可同时创建 Markdown、CSV 与 PDF 下载任务。</p>
        <label>
          来源研究
          <select aria-label="来源研究" value={researchId} onChange={(event) => chooseResearch(event.target.value)} disabled={loadingResearch || submitting}>
            <option value="">选择来源研究</option>
            {research.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        {loadingResearch ? <p role="status">正在读取可选择的研究…</p> : null}
        {!loadingResearch && !research.length ? <p>当前没有可选择的研究</p> : null}
        <label>
          服务端冻结分析块
          <select aria-label="服务端冻结分析块" value={blockId} onChange={(event) => setBlockId(event.target.value)} disabled={!researchId || loadingBlocks || submitting}>
            <option value="">选择服务端冻结分析块</option>
            {blocks.map((block) => <option key={block.id} value={block.id}>{block.title}</option>)}
          </select>
        </label>
        {loadingBlocks ? <p role="status">正在读取服务端冻结分析块…</p> : null}
        {selectedBlock ? <dl><div><dt>冻结表格行数</dt><dd>{selectedBlock.tableReference.rows.length}</dd></div></dl> : null}
        <fieldset disabled={submitting}>
          <legend>下载格式</legend>
          {formats.map(({ value, label }) => <label key={value}>
            <input type="checkbox" checked={selectedFormats.includes(value)} onChange={() => toggleFormat(value)} />
            {label}
          </label>)}
        </fieldset>
        <button type="button" className="button button-primary" disabled={!canSubmit} onClick={() => void createJobs()}>
          创建导出任务
        </button>
        {submitting ? <p role="status">正在创建导出任务…</p> : null}
        {error ? <p role="alert">{error}</p> : null}
      </div>
    </div>
    {jobs.length ? <ExportJobList jobs={jobs} downloadUrls={downloadUrls} onRequestDownload={(job) => void requestDownload(job)} /> : null}
  </section>;
}
