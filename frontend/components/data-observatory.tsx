"use client";

import Link from "next/link";
import useSWR from "swr";
import { AlertTriangle, ArrowRight, CalendarRange, Database, MapPinned, Rows3, TableProperties } from "lucide-react";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DistributionsResponse, FilterOptionsResponse, Metrics } from "@/lib/api";
import { fetcher } from "@/lib/api";

const databaseViews = [
  { name: "mv_dash_total_jobs", role: "招聘信息记录总量", source: "精确聚合值" },
  { name: "mv_dash_city_top", role: "原始工作城市文本 Top 15", source: "work_city 分组" },
  { name: "mv_dash_platform_dist", role: "三平台记录构成", source: "source_platform 分组" },
  { name: "mv_dash_trends", role: "按月招聘记录变化", source: "publish_date 按月" },
  { name: "mv_dash_jobs_cities", role: "招聘筛选城市选项", source: "原始城市文本" },
];

function formatNumber(value: number) {
  return new Intl.NumberFormat("zh-CN").format(value);
}

function formatCompact(value: number) {
  if (value >= 10_000) return `${(value / 10_000).toFixed(1)}万`;
  return formatNumber(value);
}

function DataLoading() {
  return <div className="data-loading" role="status" aria-live="polite"><Database aria-hidden="true" /><span>正在读取只读聚合视图…</span></div>;
}

export function DataObservatory() {
  const metrics = useSWR<Metrics>("/api/overview/metrics", fetcher);
  const distributions = useSWR<DistributionsResponse>("/api/overview/distributions", fetcher);
  const options = useSWR<FilterOptionsResponse>("/api/jobs/filter-options", fetcher);
  const metricsData = metrics.data;
  const distributionsData = distributions.data;
  const optionsData = options.data;
  const loading = !metricsData || !distributionsData || !optionsData;
  const error = metrics.error || distributions.error || options.error;
  const cityRows = distributionsData?.city_top15 ?? [];
  const total = metricsData?.total_jobs ?? 0;

  return (
    <div className="product-page page-frame data-observatory">
      <header className="page-intro data-intro">
        <div><p className="eyebrow">当前数据</p><h1>查看数据库里已经拥有的招聘数据。</h1><p>页面只读取 Employ26 分析库的聚合接口，展示记录规模、平台、时间和原始城市文本分布；不会把招聘信息记录称为真实岗位空缺。</p></div>
        <div className="data-intro-actions"><Link className="button button-primary" href="/jobs">进入筛选分析 <ArrowRight aria-hidden="true" /></Link><Link className="text-link" href="/detail">查看招聘记录明细</Link></div>
      </header>

      {error ? (
        <section className="data-error" role="alert"><AlertTriangle aria-hidden="true" /><div><strong>当前聚合视图读取失败</strong><p>旧结果不会被模拟数据替代。请稍后重试，或由维护员检查只读 API 与数据库连接。</p></div></section>
      ) : loading ? <DataLoading /> : (
        <>
          <section className="data-fact-strip" aria-label="当前数据库事实">
            <article><Rows3 aria-hidden="true" /><span>原始招聘信息记录</span><strong>{formatNumber(metricsData.total_jobs)}</strong><small>来源：mv_dash_total_jobs · 精确值</small></article>
            <article><Database aria-hidden="true" /><span>来源平台</span><strong>{formatNumber(metricsData.platform_count)}</strong><small>51job、Liepin、Zhilian</small></article>
            <article><MapPinned aria-hidden="true" /><span>原始 work_city 不同值</span><strong>{formatNumber(metricsData.city_count)}</strong><small>近似基数，不等于标准化城市数量</small></article>
            <article><CalendarRange aria-hidden="true" /><span>当前可筛选日期边界</span><strong className="date-value">{optionsData.date_min ?? "待核验"}<br />— {optionsData.date_max ?? "待核验"}</strong><small>不代表每个月都通过完整性检查</small></article>
          </section>

          <section className="data-quality-note" aria-labelledby="city-boundary-title">
            <AlertTriangle aria-hidden="true" />
            <div><p className="section-index">城市口径边界</p><h2 id="city-boundary-title">491 是原始城市文本基数，不是广东有 491 个城市。</h2><p>当前 `work_city` 包含“城市-区县”、空格变体和其他原始文本。下方先忠实展示数据库现状；正式 21 个地级市比较需要建立并验证城市标准化映射后才能启用。</p></div>
          </section>

          <section className="city-data-section" aria-labelledby="city-data-title">
            <div className="section-heading data-section-heading"><div><p className="section-index">城市招聘数据</p><h2 id="city-data-title">原始工作城市文本 Top 15</h2></div><p>指标：原始招聘信息记录数 · 分母：{formatNumber(total)} 条 · 未去重为真实岗位</p></div>
            <div className="city-data-grid">
              <div className="city-chart-panel" role="img" aria-label="原始工作城市文本 Top 15 横向条形图；同一数据在右侧表格中提供">
                <ResponsiveContainer width="100%" height="100%"><BarChart data={[...cityRows].reverse()} layout="vertical" margin={{ top: 8, right: 58, bottom: 8, left: 8 }}><CartesianGrid stroke="var(--studio-line)" horizontal={false} /><XAxis type="number" tickFormatter={formatCompact} tick={{ fontSize: 10, fill: "var(--studio-muted)" }} axisLine={false} tickLine={false} /><YAxis type="category" dataKey="label" width={112} tick={{ fontSize: 11, fill: "var(--studio-graphite)" }} axisLine={false} tickLine={false} /><Tooltip formatter={(value) => formatNumber(Number(value))} contentStyle={{ border: "1px solid var(--studio-line-strong)", borderRadius: 3, boxShadow: "none", fontSize: 12 }} /><Bar dataKey="value" fill="var(--studio-sage)" radius={[0, 2, 2, 0]}><LabelList dataKey="value" position="right" formatter={(value: React.ReactNode) => formatCompact(Number(value))} fill="var(--studio-graphite)" fontSize={10} /></Bar></BarChart></ResponsiveContainer>
              </div>
              <div className="city-data-table" role="region" aria-label="城市招聘记录数据表" tabIndex={0}>
                <table><caption>与条形图相同的原始工作城市文本数据</caption><thead><tr><th scope="col">序</th><th scope="col">原始城市文本</th><th scope="col">招聘记录</th><th scope="col">占全部</th></tr></thead><tbody>{cityRows.map((row, index) => <tr key={`${row.label}-${index}`}><td>{String(index + 1).padStart(2, "0")}</td><th scope="row">{row.label}</th><td>{formatNumber(row.value)}</td><td>{total ? `${(row.value / total * 100).toFixed(2)}%` : "—"}</td></tr>)}</tbody></table>
              </div>
            </div>
          </section>

          <section className="database-view-section" aria-labelledby="database-view-title">
            <div className="section-heading data-section-heading"><div><p className="section-index">数据库视图</p><h2 id="database-view-title">当前页面读取的只读聚合层</h2></div><Link className="text-link" href="/catalog">打开完整数据目录</Link></div>
            <div className="database-view-table" role="table" aria-label="数据库物化视图清单"><div className="database-view-row database-view-head" role="row"><span role="columnheader">视图</span><span role="columnheader">页面作用</span><span role="columnheader">统计来源</span><span role="columnheader">访问</span></div>{databaseViews.map((view) => <div className="database-view-row" role="row" key={view.name}><code role="cell">{view.name}</code><strong role="cell">{view.role}</strong><span role="cell">{view.source}</span><span role="cell" className="status-chip">只读</span></div>)}</div>
            <p className="data-source-note"><TableProperties aria-hidden="true" /> Employ26 实测共有 54 个 `mv_dash_*` 物化视图；这里列出本页直接使用或关联使用的部分。上游 `eps` 不在本页读取，也禁止新站执行写操作。</p>
          </section>
        </>
      )}
    </div>
  );
}
