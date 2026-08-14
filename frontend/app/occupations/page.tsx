"use client";

import useSWR from "swr";
import { AlertTriangle, CheckCircle2, ShieldCheck, TrendingUp } from "lucide-react";
import { ReportButton } from "@/components/report-button";
import { DocLink } from "@/components/doc-link";
import { OccDetailChart, OccMajorChart, OccMatchRateChart, OccMediumChart, OccMinorChart, OccPlatformStructureChart, OccScoreHistChart } from "@/components/occupations-charts";
import { ApiRequestError, fetcher, OccupationsDistributionsResponse } from "@/lib/api";

export default function OccupationsPage() {
  const { data, error } = useSWR<OccupationsDistributionsResponse>("/api/occupations/distributions", fetcher);
  const total = data?.match_rate.reduce((sum, item) => sum + item.value, 0);
  const high = data?.match_rate.find((item) => item.label === "高置信度")?.value;
  const medium = data?.match_rate.find((item) => item.label === "中置信度")?.value;
  const low = data?.match_rate.find((item) => item.label === "低置信度")?.value;

  const facts = [
    { label: "总匹配数", value: total, icon: CheckCircle2, tone: "verified" },
    { label: "高置信度", value: high, icon: ShieldCheck, tone: "verified" },
    { label: "中置信度", value: medium, icon: TrendingUp, tone: "explore" },
    { label: "低置信度", value: low, icon: AlertTriangle, tone: "warning" },
  ];

  return (
    <div className="product-page page-frame occupations-page">
      <header className="page-intro occupations-intro">
        <div>
          <p className="eyebrow">职业与质量证据</p>
          <h1>职业匹配分析，查看分类结果与质量限制</h1>
          <p>页面读取 Employ26 分析副本中的职业分类和匹配结果；匹配结果是派生研究数据，不等于招聘事实本身。</p>
          <p className="occupations-source-note"><ShieldCheck aria-hidden="true" />只读聚合视图 · 当前页面不修改原始招聘记录</p>
        </div>
        <div className="occupations-actions"><DocLink slug="occupations" /><ReportButton page="occupations" /></div>
      </header>

      <section className="occupations-facts" aria-label="职业匹配摘要">
        {data ? facts.map(({ label, value, icon: Icon, tone }) => (
          <article key={label} className={`occupations-fact occupations-fact-${tone}`}>
            <Icon aria-hidden="true" />
            <span>{label}</span>
            <strong>{value?.toLocaleString() ?? "—"}</strong>
            {total ? <small>{((value! / total) * 100).toFixed(1)}% of matched records</small> : null}
          </article>
        )) : facts.map(({ label, icon: Icon, tone }) => (
          <article key={label} className={`occupations-fact occupations-fact-${tone} occupations-fact-loading`}>
            <Icon aria-hidden="true" />
            <span>{label}</span>
            <strong>—</strong>
            <small>等待数据服务返回</small>
          </article>
        ))}
      </section>

      {error ? (
        <section className="occupations-data-error" role="alert">
          <strong>{error instanceof ApiRequestError ? error.message : "当前聚合视图读取失败"}</strong>
          <p>无法读取 Employ26 分析数据库。请确认 PostgreSQL 已启动，或联系维护员检查只读 API 与数据库连接。</p>
          <button type="button" className="button button-secondary" onClick={() => window.location.reload()}>重新加载</button>
        </section>
      ) : null}

      <section className="occupations-chart-grid" aria-label="职业匹配图表">
        <OccMajorChart data={data?.major} error={error} />
        <OccMatchRateChart data={data?.match_rate} error={error} />
        <OccMediumChart data={data?.medium_top} error={error} />
        <OccMinorChart data={data?.minor_top} error={error} />
        <OccDetailChart data={data?.detail_top} error={error} />
        <OccScoreHistChart data={data?.score_hist} error={error} />
        <OccPlatformStructureChart data={data?.platform_structure} error={error} />
      </section>

      <aside className="occupations-quality-note">
        <AlertTriangle aria-hidden="true" />
        <div><p className="section-index">质量提示</p><p>职业匹配结果属于派生数据。正式统计应持续显示匹配口径、置信度分层、未匹配记录和模型版本；不要把分类结果直接解释为确定性职业事实。</p></div>
      </aside>
    </div>
  );
}
