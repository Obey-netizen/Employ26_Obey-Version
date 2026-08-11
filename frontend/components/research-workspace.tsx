"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpenCheck,
  Check,
  Database,
  FileClock,
  Filter,
  FlaskConical,
  Info,
  Layers3,
  ListFilter,
  LoaderCircle,
  Save,
  Search,
  Table2,
} from "lucide-react";
import {
  fetcher,
  ResearchQueryPoint,
  ResearchQueryRequest,
  ResearchQueryResponse,
  ResearchRegistryResponse,
  ResearchSampleResponse,
} from "@/lib/api";
import {
  QUALITY_LAYER_LABELS,
  getResearchCompletenessLabel,
  getResearchMetricLabel,
  getResearchVariableLabel,
  QualityLayer,
  Research,
  ResearchDefinition,
  VARIABLE_REGISTRY,
} from "@/lib/research";

type InspectorTab = "evidence" | "quality" | "sample" | "interpretation" | "method";
const inspectorTabs: { id: InspectorTab; label: string }[] = [
  { id: "evidence", label: "证据" },
  { id: "quality", label: "质量" },
  { id: "sample", label: "样本" },
  { id: "interpretation", label: "人工研判" },
  { id: "method", label: "方法" },
];

const roleLabels: Record<string, string> = {
  observation: "观察",
  group: "分组",
  comparison: "比较",
  filter: "筛选",
};

const RESULT_PAGE_SIZE = 100;

function formatNumber(value: number | null | undefined) {
  return value == null ? "未提供" : new Intl.NumberFormat("zh-CN").format(value);
}

function metricName(registry: ResearchRegistryResponse | undefined, metric: string) {
  return registry?.metrics.find((item) => item.id === metric)?.name ?? getResearchMetricLabel(metric);
}

function variableName(registry: ResearchRegistryResponse | undefined, variable: string) {
  if (!variable) return "未设置";
  return registry?.variables.find((item) => item.id === variable)?.name ?? getResearchVariableLabel(variable);
}

function combinationName(registry: ResearchRegistryResponse | undefined, combinationId: string) {
  const combination = registry?.combinations.find((item) => item.id === combinationId);
  if (!combination) return "已登记的只读聚合查询组合";
  const group = combination.group_by ? `，按${variableName(registry, combination.group_by)}分组` : "";
  return `${metricName(registry, combination.metric)}，观察${variableName(registry, combination.observation)}${group}`;
}

function dataVersionName(dataVersion: string | undefined) {
  if (!dataVersion || dataVersion === "materialized-view-refresh-version-unavailable") {
    return "物化视图刷新版本尚未提供";
  }
  return dataVersion;
}

function errorMessage(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== "object") return fallback;
  const detail = "detail" in payload ? payload.detail : null;
  if (typeof detail === "string") return detail;
  if (detail && typeof detail === "object" && "message" in detail && typeof detail.message === "string") {
    return detail.message;
  }
  return fallback;
}

async function readJsonResponse(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return null;
  return response.json().catch(() => null);
}

export function ResearchWorkspace({ id }: { id: string }) {
  const [draft, setDraft] = useState<Research | null>(null);
  const { error, isLoading, mutate } = useSWR<Research>(`/research-api/research/${id}`, fetcher, {
    onSuccess: (loaded) => setDraft((current) => current ?? loaded),
  });
  const [pending, setPending] = useState<string[]>([]);
  const [inspector, setInspector] = useState<InspectorTab>("evidence");
  const [saving, setSaving] = useState<"idle" | "saving" | "saved" | "error">("saved");
  const [snapshotOpen, setSnapshotOpen] = useState(false);
  const [snapshotName, setSnapshotName] = useState("");
  const [snapshotError, setSnapshotError] = useState("");
  const { data: registry, error: registryError } = useSWR<ResearchRegistryResponse>("/api/research/registry", fetcher);
  const [queryResult, setQueryResult] = useState<ResearchQueryResponse | null>(null);
  const [resultPage, setResultPage] = useState(0);
  const [queryState, setQueryState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [queryError, setQueryError] = useState("");
  const [lastQueryRequest, setLastQueryRequest] = useState<ResearchQueryRequest | null>(null);
  const [samplePoint, setSamplePoint] = useState<ResearchQueryPoint | null>(null);
  const [sampleResult, setSampleResult] = useState<ResearchSampleResponse | null>(null);
  const [sampleLoading, setSampleLoading] = useState(false);
  const [sampleError, setSampleError] = useState("");

  const variables = registry?.variables ?? VARIABLE_REGISTRY.map((item) => ({
    ...item,
    roles: item.roles.map((role) => Object.entries(roleLabels).find(([, label]) => label === role)?.[0] ?? role),
    description: "查询注册表加载后显示完整口径。",
    recommended_metric: item.id === "hard_skill" || item.id === "hard_skill_category" || item.id === "soft_skill_dimension"
      ? "skill_tagged_record_count"
      : item.id === "occupation_major"
        ? "matched_recruitment_record_count"
        : item.id === "major_name"
          ? "major_match_association_count"
          : "recruitment_record_count",
  }));

  const selectedVariables = useMemo(() => {
    if (!draft) return new Set<string>();
    return new Set([draft.definition.observation, draft.definition.groupBy].filter(Boolean));
  }, [draft]);

  const metricLabel = useMemo(() => {
    if (!draft) return "";
    return metricName(registry, draft.definition.metric);
  }, [draft, registry]);

  const resultPageCount = Math.max(
    1,
    Math.ceil((queryResult?.points.length ?? 0) / RESULT_PAGE_SIZE),
  );
  const resultPageStart = resultPage * RESULT_PAGE_SIZE;
  const visibleResultPoints = useMemo(
    () => queryResult?.points.slice(resultPageStart, resultPageStart + RESULT_PAGE_SIZE) ?? [],
    [queryResult, resultPageStart],
  );

  function changeDefinition(patch: Partial<ResearchDefinition>, label: string, expensive = false) {
    if (!draft) return;
    setDraft({ ...draft, definition: { ...draft.definition, ...patch } });
    setSaving("idle");
    if (expensive && !pending.includes(label)) setPending([...pending, label]);
  }

  async function save(extra: Partial<Research> = {}) {
    if (!draft) return false;
    setSaving("saving");
    try {
      const response = await fetch(`/research-api/research/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...draft, ...extra }),
      });
      if (!response.ok) throw new Error("保存失败");
      const updated = (await response.json()) as Research;
      setDraft(updated);
      await mutate(updated, false);
      setSaving("saved");
      return true;
    } catch {
      setSaving("error");
      return false;
    }
  }

  function buildQueryRequest(): ResearchQueryRequest | null {
    if (!draft?.definition.observation) return null;
    const legacyMetric = draft.definition.metric === "原始招聘信息记录数"
      ? "recruitment_record_count"
      : draft.definition.metric;
    const matchingCombination = registry?.combinations.find((item) => (
      item.observation === draft.definition.observation
      && item.group_by === draft.definition.groupBy
      && (item.metric === legacyMetric || legacyMetric === "recruitment_record_count")
    ));
    const recommendedMetric = variables.find((item) => item.id === draft.definition.observation)?.recommended_metric;
    return {
      metric: matchingCombination?.metric ?? recommendedMetric ?? legacyMetric,
      observation: draft.definition.observation,
      group_by: draft.definition.groupBy,
      context: {
        date_range: draft.definition.dateRange,
        platforms: draft.definition.platforms,
        quality_layers: draft.definition.qualityLayers,
        filters: draft.definition.filters,
        comparison: draft.definition.comparison,
      },
    };
  }

  async function executeResearchQuery(request: ResearchQueryRequest) {
    setQueryState("loading");
    setQueryError("");
    setSamplePoint(null);
    setSampleResult(null);
    setSampleError("");
    try {
      const response = await fetch("/api/research/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      const payload = await readJsonResponse(response);
      if (!response.ok) throw new Error(errorMessage(payload, `招聘数据查询服务暂时不可用（HTTP ${response.status}）`));
      if (!payload) throw new Error("招聘数据查询服务返回了无法读取的响应");
      setQueryResult(payload as ResearchQueryResponse);
      setResultPage(0);
      setLastQueryRequest(request);
      setQueryState("success");
      setInspector("evidence");
      return payload as ResearchQueryResponse;
    } catch (error) {
      const detail = error instanceof Error ? error.message : "招聘数据查询请求未成功";
      setQueryError(`${detail}。请调整变量组合，或再次选择“应用变化并查询招聘数据”。`);
      setQueryState("error");
      return null;
    }
  }

  async function applyPendingChanges() {
    const request = buildQueryRequest();
    if (!request) {
      setQueryError("请先从变量目录选择一个观察变量。");
      setQueryState("error");
      return;
    }
    const definition = draft && request.metric !== draft.definition.metric
      ? { ...draft.definition, metric: request.metric }
      : draft?.definition;
    const result = await executeResearchQuery(request);
    if (!result || !draft || !definition) return;
    const evidenceReference = {
      id: result.evidence.id,
      label: `${result.metric.name} · ${combinationName(registry, result.evidence.registry_query)}`,
      note: `只读聚合视图（技术名称）${result.evidence.source_view}；结果指纹 ${result.evidence.data_fingerprint}；查询适配器版本 ${result.evidence.adapter_version}`,
    };
    const evidence = draft.evidence.some((item) => item.id === evidenceReference.id)
      ? draft.evidence
      : [...draft.evidence, evidenceReference];
    setDraft({ ...draft, definition, evidence });
    setPending([]);
    await save({ definition, evidence });
  }

  async function loadSamples(point: ResearchQueryPoint) {
    if (!lastQueryRequest || !point.sample_supported) return;
    setInspector("sample");
    setSamplePoint(point);
    setSampleLoading(true);
    setSampleError("");
    setSampleResult(null);
    try {
      const response = await fetch("/api/research/samples", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: lastQueryRequest, point_id: point.id, limit: 8 }),
      });
      const payload = await readJsonResponse(response);
      if (!response.ok) throw new Error(errorMessage(payload, `招聘信息样本服务暂时不可用（HTTP ${response.status}）`));
      if (!payload) throw new Error("招聘信息样本服务返回了无法读取的响应");
      setSampleResult(payload as ResearchSampleResponse);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "招聘信息样本读取请求未成功";
      setSampleError(`${detail}。查询结果不受影响，请返回结果表再次选择“查看招聘信息样本”。`);
    } finally {
      setSampleLoading(false);
    }
  }

  async function createSnapshot() {
    setSnapshotError("");
    try {
      const response = await fetch(`/research-api/research/${id}/snapshots`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: snapshotName }),
      });
      if (!response.ok) throw new Error("项目服务器测试空间未能创建研究快照");
      const updated = (await response.json()) as Research;
      setDraft(updated);
      await mutate(updated, false);
      setSnapshotOpen(false);
      setSnapshotName("");
      setSaving("saved");
    } catch {
      setSnapshotError("研究快照未创建，当前研究未受影响。请重试创建研究快照。");
    }
  }

  function toggleQuality(layer: QualityLayer) {
    if (!draft) return;
    const current = draft.definition.qualityLayers;
    const next = current.includes(layer) ? current.filter((item) => item !== layer) : [...current, layer];
    changeDefinition({ qualityLayers: next }, `质量层：${QUALITY_LAYER_LABELS[layer]}`, true);
  }

  if (isLoading || !draft) {
    return <div className="workspace-loading"><FlaskConical aria-hidden="true" />{error ? <><p role="alert">当前研究未能读取，研究工作区没有载入任何定义。请返回研究库后重新打开研究。</p><Link className="button button-secondary" href="/research">返回研究库</Link></> : <p role="status">正在读取项目服务器测试空间中的研究定义…</p>}</div>;
  }

  return (
    <div className="research-workspace">
      <header className="research-context-bar">
        <div>
          <Link href="/research" aria-label="返回研究库"><ArrowLeft aria-hidden="true" /></Link>
          <span className="research-id">当前研究 · 技术标识 {draft.id.slice(0, 8)}</span>
          <h1>{draft.name}</h1>
        </div>
        <div className="context-actions">
          <span className={`save-state ${saving}`} role="status">
            {saving === "saving" ? "正在保存研究" : saving === "saved" ? "研究已保存到测试空间" : saving === "error" ? "保存失败；当前修改仍保留，请重试保存研究" : "有尚未保存的研究修改"}
          </span>
          <button type="button" onClick={() => save()}><Save aria-hidden="true" />保存研究</button>
          <button type="button" onClick={() => { setSnapshotError(""); setSnapshotOpen(true); }}><FileClock aria-hidden="true" />创建研究快照</button>
        </div>
      </header>

      <div className="workspace-body">
        <aside className="variable-shelf" aria-label="数据与变量架">
          <div className="panel-title"><Layers3 aria-hidden="true" /><div><strong>数据与变量</strong><span>{registryError ? "查询注册表未载入；当前显示本地中文名称" : "选择观察变量后应用变化并查询"}</span></div></div>
          <label className="workspace-search"><Search aria-hidden="true" /><span className="sr-only">变量搜索（尚未启用）</span><input aria-label="变量搜索（尚未启用）" placeholder="变量搜索尚未启用" disabled /></label>
          <section>
            <h2>研究范围</h2>
            <div className="shelf-row is-readonly"><span>时间</span><strong>{draft.definition.dateRange}</strong><small>当前定义</small></div>
            <div className="shelf-row is-readonly"><span>平台</span><strong>{draft.definition.platforms.length} 个平台</strong><small>当前定义</small></div>
          </section>
          <section>
            <h2>变量目录</h2>
            <div className="variable-list">
              {variables.map((variable) => (
                <button
                  className={selectedVariables.has(variable.id) ? "is-selected" : ""}
                  key={variable.id}
                  type="button"
                  onClick={() => changeDefinition(
                    { observation: variable.id, metric: variable.recommended_metric },
                    `观察变量：${variable.name}`,
                    true,
                  )}
                >
                  <span className={`variable-dot group-${variable.group}`} aria-hidden="true" />
                  <span><strong>{variable.name}</strong><small>{variable.group} · {variable.roles.map((role) => roleLabels[role] ?? role).join(" / ")}</small></span>
                  {selectedVariables.has(variable.id) ? <Check aria-hidden="true" /> : null}
                </button>
              ))}
            </div>
          </section>
          <section>
            <h2>质量层</h2>
            {(Object.keys(QUALITY_LAYER_LABELS) as QualityLayer[]).map((layer) => (
              <label className={`quality-option quality-${layer}`} key={layer}>
                <input type="checkbox" checked={draft.definition.qualityLayers.includes(layer)} onChange={() => toggleQuality(layer)} />
                <span>{QUALITY_LAYER_LABELS[layer]}</span>
              </label>
            ))}
          </section>
        </aside>

        <main className="analysis-canvas" aria-label="主分析画布">
          <div className="research-question-bar">
            <div><span>研究问题</span><strong>{draft.question}</strong></div>
            <button type="button" onClick={() => setInspector("method")}><Info aria-hidden="true" />当前口径</button>
          </div>
          <div className="analysis-toolbar">
            <div className="role-slots">
              <div className="role-slot"><span>指标</span><strong>{metricLabel}</strong></div>
              <div className="role-slot"><span>观察变量</span><strong>{draft.definition.observation ? variableName(registry, draft.definition.observation) : "待选择"}</strong></div>
              <button type="button" disabled={!draft.definition.groupBy} onClick={() => changeDefinition({ groupBy: "" }, "清除分组变量", true)} aria-label={draft.definition.groupBy ? `清除分组变量：${variableName(registry, draft.definition.groupBy)}` : "当前未设置分组变量"}><span>分组变量</span><strong>{draft.definition.groupBy ? variableName(registry, draft.definition.groupBy) : "未设置"}</strong></button>
              <button type="button" disabled={!draft.definition.comparison} onClick={() => changeDefinition({ comparison: "" }, "清除比较设置", true)} aria-label={draft.definition.comparison ? `清除比较设置：${draft.definition.comparison}` : "当前未设置比较设置"}><span>比较设置</span><strong>{draft.definition.comparison || "未设置"}</strong></button>
            </div>
            <div className="view-switch" aria-label="当前结果视图">
              <span className="is-active"><Table2 aria-hidden="true" />数据表</span>
            </div>
          </div>

          <section className="analysis-result" aria-labelledby="result-title" aria-busy={queryState === "loading"}>
            <div className="result-heading">
              <div>
                <p className="section-index">{queryResult ? `招聘数据查询结果 · 查询编号 ${queryResult.query_id}` : "研究定义预览 · 尚未查询招聘数据"}</p>
                <h2 id="result-title">{queryResult?.metric.name ?? metricLabel}</h2>
              </div>
              <span className={`status-chip ${queryState === "error" ? "query-failed" : ""}`}>
                {queryState === "loading" ? "正在查询只读聚合数据" : queryState === "error" ? "新查询未应用" : queryResult && pending.length ? "当前显示上一次结果" : queryResult ? "查询结果已更新" : "等待选择变量并查询"}
              </span>
            </div>
            {queryState === "loading" ? (
              <div className="query-progress" role="status"><LoaderCircle aria-hidden="true" /><strong>正在查询已登记的只读聚合数据</strong><p>当前结果会保留到新查询成功，不会先清空画布。</p></div>
            ) : null}
            {queryError ? <div className="query-error" role="alert"><AlertTriangle aria-hidden="true" /><div><strong>{queryResult ? "新查询未应用，当前画布仍保留上一次结果" : "招聘数据查询未应用，当前画布仍无结果"}</strong><p>{queryError}</p></div></div> : null}
            {queryResult?.points.length ? (
              <div className="research-result-region">
                <div className="result-pagination" role="group" aria-label="招聘数据查询结果分页">
                  <p aria-live="polite">
                    共 {formatNumber(queryResult.points.length)} 个结果点；当前显示第 {formatNumber(resultPageStart + 1)}–{formatNumber(Math.min(resultPageStart + RESULT_PAGE_SIZE, queryResult.points.length))} 个。完整结果已保留，分页不会改变统计口径或证据编号。
                  </p>
                  <div>
                    <button type="button" disabled={resultPage === 0} onClick={() => setResultPage((page) => Math.max(0, page - 1))}>上一页</button>
                    <span>第 {formatNumber(resultPage + 1)} / {formatNumber(resultPageCount)} 页</span>
                    <button type="button" disabled={resultPage + 1 >= resultPageCount} onClick={() => setResultPage((page) => Math.min(resultPageCount - 1, page + 1))}>下一页</button>
                  </div>
                </div>
                <div className="research-result-table" tabIndex={0} role="region" aria-label={`招聘数据查询结果表格，第 ${resultPage + 1} 页，共 ${resultPageCount} 页`}>
                  <table>
                    <caption>{queryResult.metric.definition}</caption>
                    <thead><tr><th scope="col">{queryResult.group_by ? `分组变量：${variableName(registry, queryResult.group_by)}` : "序号"}</th><th scope="col">{`观察变量：${variableName(registry, queryResult.observation)}`}</th><th scope="col">{`${queryResult.metric.name}（${queryResult.metric.unit}）`}</th><th scope="col">招聘信息样本</th></tr></thead>
                    <tbody>
                      {visibleResultPoints.map((point, index) => (
                        <tr key={point.id}>
                          <td>{point.group ?? resultPageStart + index + 1}</td>
                          <th scope="row">{point.label}{point.city_code ? <small>地级市代码：{point.city_code}</small> : null}</th>
                          <td>{formatNumber(point.value)} {queryResult.metric.unit}</td>
                          <td>{point.sample_supported ? <button type="button" onClick={() => loadSamples(point)}>查看招聘信息样本</button> : <span>样本回溯规则尚未核验</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : queryResult && queryState !== "loading" ? (
              <div className="empty-chart" role="status">
                <Database aria-hidden="true" />
                <strong>查询已完成，但当前只读聚合视图没有返回记录</strong>
                <p>无返回记录不等于真实数量为零。请更换受支持的变量组合后，再次应用变化并查询招聘数据。</p>
              </div>
            ) : queryState !== "loading" ? (
              <div className="empty-chart" role="img" aria-label="尚未查询招聘数据。选择观察变量并应用变化后，页面将显示只读聚合结果。">
                <div className="chart-axis y" /><div className="chart-axis x" />
                <div className="chart-placeholder-line one" /><div className="chart-placeholder-line two" /><div className="chart-placeholder-line three" />
                <Database aria-hidden="true" />
                <strong>尚未查询招聘数据</strong>
                <p>选择观察变量后，应用变化以读取已登记的只读聚合结果。系统不会生成模拟数值，也不会执行任意数据库查询。</p>
              </div>
            ) : null}
            <dl className="result-metadata">
              <div><dt>指标与单位</dt><dd>{queryResult ? `${queryResult.metric.name} · ${queryResult.metric.unit}` : `${metricLabel} · 待查询`}</dd></div>
              <div><dt>时间范围</dt><dd>{queryResult ? `${queryResult.evidence.context.date_range || "未设置"}（仅记录，未筛选）` : draft.definition.dateRange}</dd></div>
              <div><dt>平台</dt><dd>{queryResult ? `${queryResult.evidence.context.platforms.join("、") || "全部平台"}（仅记录，未筛选）` : draft.definition.platforms.join("、")}</dd></div>
              <div><dt>质量层</dt><dd>{queryResult ? (queryResult.evidence.context.quality_layers.map((item) => QUALITY_LAYER_LABELS[item as QualityLayer] ?? item).join("、") || "未选择") : (draft.definition.qualityLayers.map((item) => QUALITY_LAYER_LABELS[item]).join("、") || "未选择")}</dd></div>
              <div><dt>本次返回 / 全量分母</dt><dd>{queryResult ? `${formatNumber(queryResult.quality.returned_value)} / ${formatNumber(queryResult.quality.denominator)}` : "查询后显示"}</dd></div>
              <div><dt>可比性</dt><dd>{queryResult ? "完整月与平台筛选尚未应用" : "待完整性与平台集合核验"}</dd></div>
            </dl>
          </section>
        </main>

        <aside className="research-inspector" aria-label="研究检查器">
          <div className="inspector-tabs" role="tablist" aria-label="检查器内容">
            {inspectorTabs.map((tab) => <button className={inspector === tab.id ? "is-active" : ""} key={tab.id} type="button" role="tab" aria-selected={inspector === tab.id} onClick={() => setInspector(tab.id)}>{tab.label}</button>)}
          </div>
          <div className="inspector-content">
            {inspector === "evidence" ? <EvidencePanel research={draft} result={queryResult} registry={registry} /> : null}
            {inspector === "quality" ? <QualityPanel research={draft} result={queryResult} /> : null}
            {inspector === "sample" ? <SamplePanel point={samplePoint} result={sampleResult} loading={sampleLoading} error={sampleError} /> : null}
            {inspector === "interpretation" ? (
              <section><p className="section-index">人工研判</p><h2>记录项目核心负责人的人工研判</h2><p className="panel-note">这里的内容由项目核心负责人撰写，不是系统或生成式 AI 生成的结论。</p><label className="interpretation-field"><span>人工研判正文</span><textarea rows={10} value={draft.interpretation} onChange={(event) => { setDraft({ ...draft, interpretation: event.target.value }); setSaving("idle"); }} placeholder="记录对事实、比较条件与限制的人工判断" /></label><button className="button button-secondary" type="button" onClick={() => save()}>保存人工研判</button></section>
            ) : null}
            {inspector === "method" ? <MethodPanel research={draft} /> : null}
          </div>
        </aside>
      </div>

      {pending.length ? (
        <div className="pending-bar" role="region" aria-label="待应用变化">
          <div><ListFilter aria-hidden="true" /><span><strong>{pending.length} 项变化尚未作用于当前结果</strong><small>{pending.join(" · ")}；只有受支持的变量组合会改变查询结果</small></span></div>
          <button type="button" onClick={applyPendingChanges} disabled={queryState === "loading"}>{queryState === "loading" ? "正在应用变化并查询" : "应用变化并查询招聘数据"}</button>
        </div>
      ) : null}

      {snapshotOpen ? (
        <div className="dialog-backdrop" role="presentation" onMouseDown={() => setSnapshotOpen(false)}>
          <section className="snapshot-dialog" role="dialog" aria-modal="true" aria-labelledby="snapshot-title" onMouseDown={(event) => event.stopPropagation()}>
            <FileClock aria-hidden="true" /><h2 id="snapshot-title">创建不可变研究快照</h2><p>研究快照冻结当前研究定义、版本、人工研判和证据引用。创建后普通编辑不会覆盖它；快照不代表数据刷新版本或查询正确性已经核验。</p>
            <label>快照名称<input autoFocus value={snapshotName} onChange={(event) => setSnapshotName(event.target.value)} placeholder={`快照 ${draft.snapshots.length + 1}`} /></label>
            {snapshotError ? <p className="inline-error" role="alert">{snapshotError}</p> : null}
            <div><button className="button button-secondary" type="button" onClick={() => setSnapshotOpen(false)}>取消创建</button><button className="button button-primary" type="button" onClick={createSnapshot}>创建研究快照</button></div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

function EvidencePanel({ research, result, registry }: { research: Research; result: ResearchQueryResponse | null; registry?: ResearchRegistryResponse }) {
  return (
    <section>
      <p className="section-index">查询证据</p>
      <h2>核查查询结果的来源与样本</h2>
      <div className="inspector-ledger">
        <div><span>证据编号（技术标识）</span><strong>{result?.evidence.id ?? "查询后生成"}</strong></div>
        <div><span>结果指纹（技术标识）</span><strong>{result?.evidence.data_fingerprint ?? "查询后生成"}</strong></div>
        <div><span>只读聚合视图（技术名称）</span><strong>{result?.evidence.source_view ?? "查询后显示"}</strong></div>
        <div><span>查询组合</span><strong>{result ? `${combinationName(registry, result.evidence.registry_query)}（技术标识：${result.evidence.registry_query}）` : "查询后显示"}</strong></div>
        <div><span>查询适配器版本</span><strong>{result?.evidence.adapter_version ?? registry?.adapter_version ?? "注册表尚未载入"}</strong></div>
        <div><span>数据刷新版本</span><strong>{dataVersionName(result?.evidence.data_version)}</strong></div>
        <div><span>城市映射版本</span><strong>{result?.evidence.city_mapping_version ?? "本次结果不涉及城市映射"}</strong></div>
        <div><span>当前研究保存的证据引用</span><strong>{research.evidence.length} 项</strong></div>
      </div>
      <div className="inspector-callout">
        <BookOpenCheck aria-hidden="true" />
        <p>{result ? `来源字段（技术标识）：${result.evidence.source_columns.join("、")}。招聘信息样本与质量账本共享同一证据编号。结果指纹用于识别返回聚合变化，但不能替代正式数据快照版本。` : "应用一个已登记且受支持的变量组合后，这里显示只读聚合视图、来源字段、查询适配器版本和样本定位信息。"}</p>
      </div>
    </section>
  );
}

function QualityPanel({ research, result }: { research: Research; result: ResearchQueryResponse | null }) {
  const exploratory = research.definition.qualityLayers.includes("exploratory");
  return <section><p className="section-index">结果质量</p><h2>核查本次返回范围、全量分母与未返回差额</h2>{exploratory ? <div className="quality-alert"><AlertTriangle aria-hidden="true" /><p><strong>探索性结果已写入研究定义。</strong>研究与导出必须持续显示降级状态。</p></div> : null}{result && !result.quality.quality_filter_applied ? <div className="quality-alert"><AlertTriangle aria-hidden="true" /><p><strong>质量层选择尚未作为数据库筛选应用。</strong>当前只读聚合视图没有质量层字段；选择已记录，但结果不能声称已按质量层过滤。</p></div> : null}<div className="quality-ledger"><div><span>全部原始招聘信息记录分母</span><strong>{result ? formatNumber(result.quality.denominator) : "查询后显示"}</strong></div><div><span>本次返回值</span><strong>{result ? formatNumber(result.quality.returned_value) : "查询后显示"}</strong></div><div><span>未返回或未匹配差额</span><strong>{result ? formatNumber(result.quality.residual_or_not_returned) : "查询后显示"}</strong></div><div><span>本次返回范围</span><strong>{result ? getResearchCompletenessLabel(result.quality.completeness) : "查询后显示"}</strong></div>{result?.quality.city_mapping ? <><div><span>成功映射的原始城市行</span><strong>{formatNumber(result.quality.city_mapping.source_rows_mapped)}</strong></div><div><span>未映射的原始城市行</span><strong>{formatNumber(result.quality.city_mapping.source_rows_unmapped)}</strong></div></> : null}</div>{result?.quality.limitations.length ? <ul className="quality-limitations">{result.quality.limitations.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="panel-note">查询后显示当前结果的返回范围和限制。已知技能抽取覆盖率为 79%、精确率为 72%，均未达到历史目标。</p>}</section>;
}

function SamplePanel({ point, result, loading, error }: { point: ResearchQueryPoint | null; result: ResearchSampleResponse | null; loading: boolean; error: string }) {
  return <section><p className="section-index">招聘信息样本</p><h2>{point ? `${point.group ? `${point.group} · ` : ""}${point.label}的有限样本` : "从结果表选择一个结果点"}</h2>{loading ? <div className="sample-loading" role="status"><LoaderCircle aria-hidden="true" />正在按查询证据读取有限招聘信息样本…</div> : null}{error ? <div className="quality-alert" role="alert"><AlertTriangle aria-hidden="true" /><p>{error}</p></div> : null}{result ? <><div className="sample-list">{result.rows.map((row) => <article key={row.recruitment_record_id}><strong>{row.job_title || "未提供岗位标题"}</strong><span>{row.source_platform || "来源平台未提供"} · {row.work_city || "原始工作城市未提供"}</span><small>{row.publish_date || "发布日期未提供"} · 招聘信息记录技术标识：{row.recruitment_record_id}</small></article>)}</div><p className="panel-note">{result.note} 样本数量有限，不代表完整招聘明细。</p></> : !loading && !error ? <div className="inspector-callout"><Filter aria-hidden="true" /><p>在主结果表选择“查看招聘信息样本”。技能与专业等尚未核验可逆规则的派生结果不会开放样本回溯。</p></div> : null}</section>;
}

function MethodPanel({ research }: { research: Research }) {
  return <section><p className="section-index">当前研究方法</p><h2>查看记录单位和复现版本</h2><dl className="method-ledger"><div><dt>记录单位</dt><dd>招聘信息记录，不等同真实岗位空缺、招聘人数或就业人数</dd></div><div><dt>数据版本</dt><dd>{research.versions.data}</dd></div><div><dt>模型版本</dt><dd>{research.versions.model}</dd></div><div><dt>指标字典版本</dt><dd>{research.versions.metricDictionary}</dd></div><div><dt>应用版本</dt><dd>{research.versions.application}</dd></div></dl><Link className="text-link" href="/methodology">查看完整方法与质量规则</Link></section>;
}
