"use client";

import { useEffect, useMemo, useState } from "react";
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
  Save,
  Search,
  Table2,
} from "lucide-react";
import { fetcher } from "@/lib/api";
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

export function ResearchWorkspace({ id }: { id: string }) {
  const { data, error, isLoading, mutate } = useSWR<Research>(`/research-api/research/${id}`, fetcher);
  const [draft, setDraft] = useState<Research | null>(null);
  const [pending, setPending] = useState<string[]>([]);
  const [inspector, setInspector] = useState<InspectorTab>("evidence");
  const [saving, setSaving] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [snapshotOpen, setSnapshotOpen] = useState(false);
  const [snapshotName, setSnapshotName] = useState("");

  useEffect(() => {
    if (data && !draft) setDraft(data);
  }, [data, draft]);

  const selectedVariables = useMemo(() => {
    if (!draft) return new Set<string>();
    return new Set([draft.definition.observation, draft.definition.groupBy].filter(Boolean));
  }, [draft]);

  function changeDefinition(patch: Partial<ResearchDefinition>, label: string, expensive = false) {
    if (!draft) return;
    setDraft({ ...draft, definition: { ...draft.definition, ...patch } });
    setSaving("idle");
    if (expensive && !pending.includes(label)) setPending([...pending, label]);
  }

  async function save(extra: Partial<Research> = {}) {
    if (!draft) return;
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
    } catch {
      setSaving("error");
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
              {VARIABLE_REGISTRY.map((variable) => (
                <button
                  className={selectedVariables.has(variable.id) ? "is-selected" : ""}
                  key={variable.id}
                  type="button"
                  onClick={() => changeDefinition({ observation: variable.id }, `观察变量：${variable.name}`, true)}
                >
                  <span className={`variable-dot group-${variable.group}`} aria-hidden="true" />
                  <span><strong>{variable.name}</strong><small>{variable.group} · {variable.roles.join(" / ")}</small></span>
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
              <button type="button"><span>指标</span><strong>{draft.definition.metric}</strong></button>
              <button type="button"><span>观察</span><strong>{draft.definition.observation || "待选择"}</strong></button>
              <button type="button"><span>分组</span><strong>{draft.definition.groupBy || "未设置"}</strong></button>
              <button type="button"><span>比较</span><strong>{draft.definition.comparison || "未设置"}</strong></button>
            </div>
            <div className="view-switch" aria-label="视图类型">
              <button className="is-active" type="button" aria-label="图表视图"><BarChart3 aria-hidden="true" /></button>
              <button type="button" aria-label="数据表视图"><Table2 aria-hidden="true" /></button>
            </div>
          </div>

          <section className="analysis-result" aria-labelledby="result-title">
            <div className="result-heading">
              <div><p className="section-index">结构预览 · 尚未执行查询</p><h2 id="result-title">{draft.definition.metric}</h2></div>
              <span className="status-chip">等待确定性查询适配</span>
            </div>
            <div className="empty-chart" role="img" aria-label="尚无查询结果。应用变量变化并完成查询适配后显示图表。">
              <div className="chart-axis y" /><div className="chart-axis x" />
              <div className="chart-placeholder-line one" /><div className="chart-placeholder-line two" /><div className="chart-placeholder-line three" />
              <Database aria-hidden="true" />
              <strong>变量结构已经建立，数据查询尚未执行</strong>
              <p>不会使用模拟数值填充正式研究结果。完成查询注册表适配后，这里保留旧结果直到新查询成功。</p>
            </div>
            <dl className="result-metadata">
              <div><dt>指标与单位</dt><dd>{draft.definition.metric} · 条</dd></div>
              <div><dt>时间范围</dt><dd>{draft.definition.dateRange}</dd></div>
              <div><dt>平台</dt><dd>{draft.definition.platforms.join("、")}</dd></div>
              <div><dt>质量层</dt><dd>{draft.definition.qualityLayers.map((item) => QUALITY_LAYER_LABELS[item]).join("、") || "未选择"}</dd></div>
              <div><dt>样本量 / 分母</dt><dd>待查询</dd></div>
              <div><dt>可比性</dt><dd>待完整性与平台集合核验</dd></div>
            </dl>
          </section>
        </main>

        <aside className="research-inspector" aria-label="研究检查器">
          <div className="inspector-tabs" role="tablist" aria-label="检查器内容">
            {inspectorTabs.map((tab) => <button className={inspector === tab.id ? "is-active" : ""} key={tab.id} type="button" role="tab" aria-selected={inspector === tab.id} onClick={() => setInspector(tab.id)}>{tab.label}</button>)}
          </div>
          <div className="inspector-content">
            {inspector === "evidence" ? <EvidencePanel research={draft} /> : null}
            {inspector === "quality" ? <QualityPanel research={draft} /> : null}
            {inspector === "sample" ? <SamplePanel /> : null}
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
          <button type="button" onClick={() => { setPending([]); save(); }}>应用变化</button>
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

function EvidencePanel({ research }: { research: Research }) {
  return <section><p className="section-index">证据</p><h2>结果必须能回到样本</h2><div className="inspector-ledger"><div><span>当前证据引用</span><strong>{research.evidence.length}</strong></div><div><span>查询结果</span><strong>尚未执行</strong></div><div><span>来源平台</span><strong>{research.definition.platforms.length}</strong></div></div><div className="inspector-callout"><BookOpenCheck aria-hidden="true" /><p>聚合查询接入后，证据将保存变量、筛选、样本定位和数据版本，不只保存截图。</p></div></section>;
}

function QualityPanel({ research }: { research: Research }) {
  const exploratory = research.definition.qualityLayers.includes("exploratory");
  return <section><p className="section-index">质量</p><h2>限制不会从分母中消失</h2>{exploratory ? <div className="quality-alert"><AlertTriangle aria-hidden="true" /><p><strong>探索性结果已纳入</strong>研究与导出必须持续显示降级状态。</p></div> : null}<div className="quality-ledger"><div><span>已验证</span><strong>{research.definition.qualityLayers.includes("verified") ? "纳入" : "排除"}</strong></div><div><span>高置信度</span><strong>{research.definition.qualityLayers.includes("high-confidence") ? "纳入" : "排除"}</strong></div><div><span>探索性</span><strong>{exploratory ? "主动纳入" : "排除"}</strong></div><div><span>未匹配/未处理</span><strong>必须计数</strong></div></div><p className="panel-note">技能抽取覆盖率 79%、精确率 72%，均未达到历史目标。</p></section>;
}

function SamplePanel() {
  return <section><p className="section-index">样本</p><h2>当前没有可展示样本</h2><div className="inspector-callout"><Filter aria-hidden="true" /><p>样本只在确定性查询成功后按当前筛选加载。维护员界面默认不展示完整招聘明细。</p></div></section>;
}

function MethodPanel({ research }: { research: Research }) {
  return <section><p className="section-index">方法</p><h2>当前研究口径</h2><dl className="method-ledger"><div><dt>记录单位</dt><dd>招聘信息记录，不等同真实岗位空缺</dd></div><div><dt>数据版本</dt><dd>{research.versions.data}</dd></div><div><dt>模型版本</dt><dd>{research.versions.model}</dd></div><div><dt>指标字典</dt><dd>{research.versions.metricDictionary}</dd></div><div><dt>应用版本</dt><dd>{research.versions.application}</dd></div></dl><Link className="text-link" href="/methodology">阅读完整方法与质量</Link></section>;
}
