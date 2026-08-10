"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  BookOpenCheck,
  Check,
  ChevronRight,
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

function formatNumber(value: number | null | undefined) {
  return value == null ? "未提供" : new Intl.NumberFormat("zh-CN").format(value);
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

export function ResearchWorkspace({ id }: { id: string }) {
  const [draft, setDraft] = useState<Research | null>(null);
  const { error, isLoading, mutate } = useSWR<Research>(`/research-api/research/${id}`, fetcher, {
    onSuccess: (loaded) => setDraft((current) => current ?? loaded),
  });
  const [pending, setPending] = useState<string[]>([]);
  const [inspector, setInspector] = useState<InspectorTab>("evidence");
  const [saving, setSaving] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [snapshotOpen, setSnapshotOpen] = useState(false);
  const [snapshotName, setSnapshotName] = useState("");
  const { data: registry } = useSWR<ResearchRegistryResponse>("/api/research/registry", fetcher);
  const [queryResult, setQueryResult] = useState<ResearchQueryResponse | null>(null);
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
    recommended_metric: item.id === "hard_skill" || item.id === "soft_skill_dimension"
      ? "skill_tagged_record_count"
      : item.id === "occupation_major"
        ? "matched_recruitment_record_count"
        : item.id === "major_name"
          ? "major_matched_record_count"
          : "recruitment_record_count",
  }));

  const selectedVariables = useMemo(() => {
    if (!draft) return new Set<string>();
    return new Set([draft.definition.observation, draft.definition.groupBy].filter(Boolean));
  }, [draft]);

  const metricLabel = useMemo(() => {
    if (!draft) return "";
    return registry?.metrics.find((item) => item.id === draft.definition.metric)?.name
      ?? (draft.definition.metric === "原始招聘信息记录数" ? draft.definition.metric : draft.definition.metric);
  }, [draft, registry]);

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
      const payload = (await response.json()) as ResearchQueryResponse | unknown;
      if (!response.ok) throw new Error(errorMessage(payload, "确定性查询失败"));
      setQueryResult(payload as ResearchQueryResponse);
      setLastQueryRequest(request);
      setQueryState("success");
      setInspector("evidence");
      return payload as ResearchQueryResponse;
    } catch (error) {
      setQueryError(error instanceof Error ? error.message : "确定性查询失败");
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
      label: `${result.metric.name} · ${result.evidence.registry_query}`,
      note: `来源 ${result.evidence.source_view}；结果指纹 ${result.evidence.data_fingerprint}；适配器 ${result.evidence.adapter_version}`,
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
      const payload = (await response.json()) as ResearchSampleResponse | unknown;
      if (!response.ok) throw new Error(errorMessage(payload, "样本回溯失败"));
      setSampleResult(payload as ResearchSampleResponse);
    } catch (error) {
      setSampleError(error instanceof Error ? error.message : "样本回溯失败");
    } finally {
      setSampleLoading(false);
    }
  }

  async function createSnapshot() {
    const response = await fetch(`/research-api/research/${id}/snapshots`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: snapshotName }),
    });
    if (!response.ok) return setSaving("error");
    const updated = (await response.json()) as Research;
    setDraft(updated);
    await mutate(updated, false);
    setSnapshotOpen(false);
    setSnapshotName("");
    setSaving("saved");
  }

  function toggleQuality(layer: QualityLayer) {
    if (!draft) return;
    const current = draft.definition.qualityLayers;
    const next = current.includes(layer) ? current.filter((item) => item !== layer) : [...current, layer];
    changeDefinition({ qualityLayers: next }, `质量层：${QUALITY_LAYER_LABELS[layer]}`, true);
  }

  if (isLoading || !draft) {
    return <div className="workspace-loading"><FlaskConical aria-hidden="true" /><p>{error ? "研究加载失败，请返回研究库重试。" : "正在恢复研究定义…"}</p></div>;
  }

  return (
    <div className="research-workspace">
      <header className="research-context-bar">
        <div>
          <Link href="/research" aria-label="返回研究库"><ArrowLeft aria-hidden="true" /></Link>
          <span className="research-id">研究 · {draft.id.slice(0, 8)}</span>
          <h1>{draft.name}</h1>
        </div>
        <div className="context-actions">
          <span className={`save-state ${saving}`} role="status">
            {saving === "saving" ? "正在保存" : saving === "saved" ? "已保存" : saving === "error" ? "保存失败" : "有本地变化"}
          </span>
          <button type="button" onClick={() => save()}><Save aria-hidden="true" />保存</button>
          <button type="button" onClick={() => setSnapshotOpen(true)}><FileClock aria-hidden="true" />创建快照</button>
        </div>
      </header>

      <div className="workspace-body">
        <aside className="variable-shelf" aria-label="数据与变量架">
          <div className="panel-title"><Layers3 aria-hidden="true" /><div><strong>数据与变量</strong><span>点击选择变量角色</span></div></div>
          <label className="workspace-search"><Search aria-hidden="true" /><span className="sr-only">搜索变量</span><input placeholder="搜索变量" /></label>
          <section>
            <h2>研究范围</h2>
            <button className="shelf-row" type="button"><span>时间</span><strong>{draft.definition.dateRange}</strong><ChevronRight aria-hidden="true" /></button>
            <button className="shelf-row" type="button"><span>平台</span><strong>{draft.definition.platforms.length} 个平台</strong><ChevronRight aria-hidden="true" /></button>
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
              <button type="button"><span>指标</span><strong>{metricLabel}</strong></button>
              <button type="button"><span>观察</span><strong>{draft.definition.observation || "待选择"}</strong></button>
              <button type="button" onClick={() => draft.definition.groupBy && changeDefinition({ groupBy: "" }, "清除分组变量", true)} aria-label={draft.definition.groupBy ? "清除当前分组变量" : "当前未设置分组变量"}><span>分组</span><strong>{draft.definition.groupBy || "未设置"}</strong></button>
              <button type="button" onClick={() => draft.definition.comparison && changeDefinition({ comparison: "" }, "清除比较设置", true)} aria-label={draft.definition.comparison ? "清除当前比较设置" : "当前未设置比较设置"}><span>比较</span><strong>{draft.definition.comparison || "未设置"}</strong></button>
            </div>
            <div className="view-switch" aria-label="视图类型">
              <button className="is-active" type="button" aria-label="图表视图"><BarChart3 aria-hidden="true" /></button>
              <button type="button" aria-label="数据表视图"><Table2 aria-hidden="true" /></button>
            </div>
          </div>

          <section className="analysis-result" aria-labelledby="result-title" aria-busy={queryState === "loading"}>
            <div className="result-heading">
              <div>
                <p className="section-index">{queryResult ? `确定性查询 · ${queryResult.query_id}` : "结构预览 · 尚未执行查询"}</p>
                <h2 id="result-title">{queryResult?.metric.name ?? metricLabel}</h2>
              </div>
              <span className={`status-chip ${queryState === "error" ? "query-failed" : ""}`}>
                {queryState === "loading" ? "正在读取真实聚合" : queryState === "error" ? "查询未应用" : queryResult && pending.length ? "旧结果 · 待应用" : queryResult ? "真实聚合已载入" : "等待应用变量"}
              </span>
            </div>
            {queryState === "loading" ? (
              <div className="query-progress" role="status"><LoaderCircle aria-hidden="true" /><strong>正在读取注册表允许的物化视图</strong><p>旧结果会保留到新查询成功，不会先清空画布。</p></div>
            ) : null}
            {queryError ? <div className="query-error" role="alert"><AlertTriangle aria-hidden="true" /><div><strong>当前研究定义没有覆盖旧结果</strong><p>{queryError}</p></div></div> : null}
            {queryResult ? (
              <div className="research-result-table" tabIndex={0} role="region" aria-label="确定性研究结果表格">
                <table>
                  <caption>{queryResult.metric.definition}</caption>
                  <thead><tr><th scope="col">{queryResult.group_by ? "分组" : "序号"}</th><th scope="col">观察值</th><th scope="col">数值</th><th scope="col">证据回溯</th></tr></thead>
                  <tbody>
                    {queryResult.points.map((point, index) => (
                      <tr key={point.id}>
                        <td>{point.group ?? index + 1}</td>
                        <th scope="row">{point.label}{point.city_code ? <small>{point.city_code}</small> : null}</th>
                        <td>{formatNumber(point.value)} {queryResult.metric.unit}</td>
                        <td>{point.sample_supported ? <button type="button" onClick={() => loadSamples(point)}>查看样本</button> : <span>规则待核验</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : queryState !== "loading" ? (
              <div className="empty-chart" role="img" aria-label="尚无查询结果。选择变量并应用变化后显示真实聚合。">
                <div className="chart-axis y" /><div className="chart-axis x" />
                <div className="chart-placeholder-line one" /><div className="chart-placeholder-line two" /><div className="chart-placeholder-line three" />
                <Database aria-hidden="true" />
                <strong>变量结构已经建立，等待执行确定性查询</strong>
                <p>只执行注册表允许的真实 mv_dash_* 组合，不使用模拟数值，也不回退任意 SQL。</p>
              </div>
            ) : null}
            <dl className="result-metadata">
              <div><dt>指标与单位</dt><dd>{queryResult ? `${queryResult.metric.name} · ${queryResult.metric.unit}` : `${metricLabel} · 待查询`}</dd></div>
              <div><dt>时间范围</dt><dd>{queryResult ? `${queryResult.evidence.context.date_range || "未设置"}（仅记录，未筛选）` : draft.definition.dateRange}</dd></div>
              <div><dt>平台</dt><dd>{queryResult ? `${queryResult.evidence.context.platforms.join("、") || "全部平台"}（仅记录，未筛选）` : draft.definition.platforms.join("、")}</dd></div>
              <div><dt>质量层</dt><dd>{queryResult ? (queryResult.evidence.context.quality_layers.map((item) => QUALITY_LAYER_LABELS[item as QualityLayer] ?? item).join("、") || "未选择") : (draft.definition.qualityLayers.map((item) => QUALITY_LAYER_LABELS[item]).join("、") || "未选择")}</dd></div>
              <div><dt>返回值 / 分母</dt><dd>{queryResult ? `${formatNumber(queryResult.quality.returned_value)} / ${formatNumber(queryResult.quality.denominator)}` : "待查询"}</dd></div>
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
              <section><p className="section-index">人工研判</p><h2>负责人的判断空间</h2><p className="panel-note">这里的内容属于人工研判，不是系统生成结论。</p><label className="interpretation-field"><span>研判正文</span><textarea rows={10} value={draft.interpretation} onChange={(event) => { setDraft({ ...draft, interpretation: event.target.value }); setSaving("idle"); }} placeholder="记录对事实、比较与限制的人工判断…" /></label><button className="button button-secondary" type="button" onClick={() => save()}>保存人工研判</button></section>
            ) : null}
            {inspector === "method" ? <MethodPanel research={draft} /> : null}
          </div>
        </aside>
      </div>

      {pending.length ? (
        <div className="pending-bar" role="region" aria-label="待应用变化">
          <div><ListFilter aria-hidden="true" /><span><strong>{pending.length} 项待应用变化</strong><small>{pending.join(" · ")}</small></span></div>
          <button type="button" onClick={applyPendingChanges} disabled={queryState === "loading"}>{queryState === "loading" ? "正在应用" : "应用变化并查询"}</button>
        </div>
      ) : null}

      {snapshotOpen ? (
        <div className="dialog-backdrop" role="presentation" onMouseDown={() => setSnapshotOpen(false)}>
          <section className="snapshot-dialog" role="dialog" aria-modal="true" aria-labelledby="snapshot-title" onMouseDown={(event) => event.stopPropagation()}>
            <FileClock aria-hidden="true" /><h2 id="snapshot-title">创建不可变研究快照</h2><p>快照冻结当前研究定义、版本、人工研判和证据引用。创建后普通编辑不会覆盖它。</p>
            <label>快照名称<input autoFocus value={snapshotName} onChange={(event) => setSnapshotName(event.target.value)} placeholder={`快照 ${draft.snapshots.length + 1}`} /></label>
            <div><button className="button button-secondary" type="button" onClick={() => setSnapshotOpen(false)}>取消</button><button className="button button-primary" type="button" onClick={createSnapshot}>创建快照</button></div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

function EvidencePanel({ research, result, registry }: { research: Research; result: ResearchQueryResponse | null; registry?: ResearchRegistryResponse }) {
  return <section><p className="section-index">证据</p><h2>结果必须能回到样本</h2><div className="inspector-ledger"><div><span>证据编号</span><strong>{result?.evidence.id ?? "待查询"}</strong></div><div><span>结果指纹</span><strong>{result?.evidence.data_fingerprint ?? "待查询"}</strong></div><div><span>来源视图</span><strong>{result?.evidence.source_view ?? "待查询"}</strong></div><div><span>注册组合</span><strong>{result?.evidence.registry_query ?? "待查询"}</strong></div><div><span>适配器版本</span><strong>{result?.evidence.adapter_version ?? registry?.adapter_version ?? "载入中"}</strong></div><div><span>数据版本</span><strong>{result?.evidence.data_version ?? "待建立"}</strong></div><div><span>城市映射</span><strong>{result?.evidence.city_mapping_version ?? "本结果不涉及"}</strong></div><div><span>研究内引用</span><strong>{research.evidence.length}</strong></div></div><div className="inspector-callout"><BookOpenCheck aria-hidden="true" /><p>{result ? `本次证据记录列 ${result.evidence.source_columns.join("、")}，样本回溯与质量账本共享同一证据编号。结果指纹会随返回聚合变化，但不能替代正式数据快照版本。` : "应用一个注册表支持的变量组合后，这里记录真实视图、列、版本和样本定位。"}</p></div></section>;
}

function QualityPanel({ research, result }: { research: Research; result: ResearchQueryResponse | null }) {
  const exploratory = research.definition.qualityLayers.includes("exploratory");
  return <section><p className="section-index">质量</p><h2>限制不会从分母中消失</h2>{exploratory ? <div className="quality-alert"><AlertTriangle aria-hidden="true" /><p><strong>探索性结果已纳入研究定义</strong>研究与导出必须持续显示降级状态。</p></div> : null}{result && !result.quality.quality_filter_applied ? <div className="quality-alert"><AlertTriangle aria-hidden="true" /><p><strong>质量层尚未作为数据库筛选应用</strong>当前物化视图没有质量层列；选择被记录，但结果不能声称已按层过滤。</p></div> : null}<div className="quality-ledger"><div><span>全量分母</span><strong>{formatNumber(result?.quality.denominator)}</strong></div><div><span>本视图返回值</span><strong>{formatNumber(result?.quality.returned_value)}</strong></div><div><span>差额 / 未返回</span><strong>{formatNumber(result?.quality.residual_or_not_returned)}</strong></div><div><span>覆盖类型</span><strong>{result?.quality.completeness ?? "待查询"}</strong></div>{result?.quality.city_mapping ? <><div><span>已映射原始行</span><strong>{formatNumber(result.quality.city_mapping.source_rows_mapped)}</strong></div><div><span>未映射原始行</span><strong>{formatNumber(result.quality.city_mapping.source_rows_unmapped)}</strong></div></> : null}</div>{result?.quality.limitations.length ? <ul className="quality-limitations">{result.quality.limitations.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="panel-note">技能抽取覆盖率 79%、精确率 72%，均未达到历史目标。</p>}</section>;
}

function SamplePanel({ point, result, loading, error }: { point: ResearchQueryPoint | null; result: ResearchSampleResponse | null; loading: boolean; error: string }) {
  return <section><p className="section-index">样本</p><h2>{point ? `${point.group ? `${point.group} · ` : ""}${point.label}` : "选择结果点回溯样本"}</h2>{loading ? <div className="sample-loading" role="status"><LoaderCircle aria-hidden="true" />正在按证据点加载有限样本…</div> : null}{error ? <div className="quality-alert" role="alert"><AlertTriangle aria-hidden="true" /><p>{error}</p></div> : null}{result ? <><div className="sample-list">{result.rows.map((row) => <article key={row.recruitment_record_id}><strong>{row.job_title || "未提供岗位标题"}</strong><span>{row.source_platform || "平台未知"} · {row.work_city || "城市未知"}</span><small>{row.publish_date || "日期未知"} · 记录 {row.recruitment_record_id}</small></article>)}</div><p className="panel-note">{result.note}</p></> : !loading && !error ? <div className="inspector-callout"><Filter aria-hidden="true" /><p>在主结果表选择“查看样本”。技能与专业等尚未核验可逆规则的派生结果不会开放样本按钮。</p></div> : null}</section>;
}

function MethodPanel({ research }: { research: Research }) {
  return <section><p className="section-index">方法</p><h2>当前研究口径</h2><dl className="method-ledger"><div><dt>记录单位</dt><dd>招聘信息记录，不等同真实岗位空缺</dd></div><div><dt>数据版本</dt><dd>{research.versions.data}</dd></div><div><dt>模型版本</dt><dd>{research.versions.model}</dd></div><div><dt>指标字典</dt><dd>{research.versions.metricDictionary}</dd></div><div><dt>应用版本</dt><dd>{research.versions.application}</dd></div></dl><Link className="text-link" href="/methodology">阅读完整方法与质量</Link></section>;
}
