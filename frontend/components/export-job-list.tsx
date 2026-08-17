export type ExportJobSummary = {
  id: string;
  format: "csv" | "xlsx" | "pdf" | "docx" | "zip";
  stage: "queued" | "generating" | "completed" | "failed" | "cancelled" | "expired";
  created_at: string;
  expires_at: string;
  parent_job_id: string | null;
};

const stageLabels: Record<ExportJobSummary["stage"], string> = {
  queued: "等待生成",
  generating: "正在生成",
  completed: "已生成，下载授权待接入",
  failed: "生成失败",
  cancelled: "已取消",
  expired: "已过期，可重试",
};

type ExportJobListProps = {
  jobs: ExportJobSummary[];
  downloadUrls?: Record<string, string>;
  onRequestDownload?: (job: ExportJobSummary) => void;
};

export function ExportJobList({ jobs, downloadUrls = {}, onRequestDownload }: ExportJobListProps) {
  if (!jobs.length) return <p>当前没有导出任务。</p>;
  return <section aria-label="导出任务状态">
    <h2>导出任务</h2>
    <ul>
      {jobs.map((job) => <li key={job.id}>
        <strong>{job.format.toUpperCase()}</strong>
        <span>{stageLabels[job.stage]}</span>
        <time dateTime={job.created_at}>创建于 {new Date(job.created_at).toLocaleString("zh-CN")}</time>
        {job.stage === "completed" && downloadUrls[job.id]
          ? <a href={downloadUrls[job.id]} download>下载 {job.format.toUpperCase()}</a>
          : null}
        {job.stage === "completed" && !downloadUrls[job.id] && onRequestDownload
          ? <button type="button" onClick={() => onRequestDownload(job)}>获取 {job.format.toUpperCase()} 下载链接</button>
          : null}
      </li>)}
    </ul>
  </section>;
}
