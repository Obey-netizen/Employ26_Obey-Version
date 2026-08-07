"use client";

import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { ChartCard, COLORS } from "@/components/charts";
import { DistributionItem, PlatformStructureItem } from "@/lib/api";

const TOOLTIP_STYLE = {
  borderRadius: "8px", border: "1px solid #E2E8F0", background: "#fff",
  boxShadow: "0 10px 25px -5px rgba(0,0,0,0.1), 0 4px 10px -6px rgba(0,0,0,0.1)",
  padding: "8px 12px", fontSize: "13px",
};
const TOOLTIP_WRAPPER = { zIndex: 100 };

function fmt(v: unknown) { const n = Number(v); return n >= 1e4 ? `${(n / 1e4).toFixed(1)}万` : n.toLocaleString(); }

function HBar({ data, marginLeft = 120, color, truncateAt }: {
  data?: DistributionItem[]; marginLeft?: number; color: string; truncateAt?: number;
}) {
  const sorted = data ? [...data].sort((a, b) => a.value - b.value) : undefined;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={sorted} layout="vertical" margin={{ top: 2, right: 20, bottom: 2, left: marginLeft }}>
        <defs><linearGradient id={`g-occ-${color.replace("#", "")}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor={color} stopOpacity={0.7} /><stop offset="100%" stopColor={color} stopOpacity={1} /></linearGradient></defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
        <XAxis type="number" tickFormatter={fmt} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="label" width={marginLeft > 100 ? 80 : marginLeft - 5} interval={0} tick={{ fontSize: 10, fill: "#475569" }} axisLine={false} tickLine={false}
          tickFormatter={truncateAt ? (v: string) => v.length > 6 ? `${v.slice(0, truncateAt)}…` : v : undefined} />
        <Tooltip formatter={fmt} contentStyle={TOOLTIP_STYLE} wrapperStyle={TOOLTIP_WRAPPER} />
        <Bar dataKey="value" fill={`url(#g-occ-${color.replace("#", "")})`} radius={[0, 6, 6, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function OccMajorChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  const top = data?.[0];
  return (<ChartCard title="职业大类分布" subtitle={top ? `${top.label} 数量最多（${fmt(top.value)} 条）` : undefined} data={data} error={error}><HBar data={data} marginLeft={120} color={COLORS[3]} truncateAt={13} /></ChartCard>);
}
export function OccMediumChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  const top = data?.[0];
  return (<ChartCard title="职业中类分布 Top 15" subtitle={top ? `${top.label} 居首（${fmt(top.value)} 条）` : undefined} data={data} error={error}><HBar data={data} marginLeft={160} color={COLORS[0]} truncateAt={13} /></ChartCard>);
}
export function OccMinorChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (<ChartCard title="职业小类分布 Top 15" subtitle="约 55% 记录可定位到小类" data={data} error={error}><HBar data={data} marginLeft={160} color={COLORS[2]} truncateAt={13} /></ChartCard>);
}
export function OccDetailChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (<ChartCard title="职业细类 Top 15" data={data} error={error}><HBar data={data} marginLeft={180} color={COLORS[1]} truncateAt={13} /></ChartCard>);
}

export function OccMatchRateChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  const total = data?.reduce((s, d) => s + d.value, 0) ?? 0;
  const high = data?.find(d => d.label === "高置信度");
  return (
    <ChartCard title="职业匹配成功率" subtitle={high ? `高置信度 ${fmt(high.value)} 条（${((high.value / total) * 100).toFixed(1)}%）` : undefined} data={data} error={error}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart><Pie data={data} dataKey="value" nameKey="label" cx="50%" cy="50%" innerRadius={52} outerRadius={88} paddingAngle={2}
          label={(({ name, percent }: Record<string, unknown>) => `${name} ${((Number(percent)) * 100).toFixed(0)}%`) as any}>
          {(data ?? []).map((_, i) => (<Cell key={i} fill={COLORS[i % COLORS.length]} stroke="#fff" strokeWidth={2} />))}
        </Pie><Tooltip formatter={fmt} contentStyle={TOOLTIP_STYLE} wrapperStyle={TOOLTIP_WRAPPER} /><Legend iconType="circle" iconSize={8} /></PieChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function OccScoreHistChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (
    <ChartCard title="Top1 匹配分数分布（20 桶）" data={data} error={error}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ bottom: 28 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="label" interval={0} angle={-45} textAnchor="end" height={50} tick={{ fontSize: 9, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={fmt} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
          <Tooltip formatter={fmt} contentStyle={TOOLTIP_STYLE} wrapperStyle={TOOLTIP_WRAPPER} />
          <Bar dataKey="value" fill={COLORS[4]} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

function pivotPlatformStructure(rows: PlatformStructureItem[]) {
  const platforms = Array.from(new Set(rows.map((r) => r.platform))).sort();
  const byMajor = new Map<string, Record<string, string | number>>();
  for (const r of rows) {
    let entry = byMajor.get(r.major);
    if (!entry) { entry = { major: r.major }; byMajor.set(r.major, entry); }
    entry[r.platform] = r.value;
  }
  const data = Array.from(byMajor.values()).map((entry) => { for (const p of platforms) { if (entry[p] === undefined) entry[p] = 0; } return entry; });
  return { data, platforms };
}

export function OccPlatformStructureChart({ data, error }: { data?: PlatformStructureItem[]; error?: unknown }) {
  const pivoted = data ? pivotPlatformStructure(data) : undefined;
  return (
    <ChartCard title="平台 × 职业大类结构对比" data={pivoted?.data} error={error}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={pivoted?.data} margin={{ bottom: 28 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="major" interval={0} angle={-30} textAnchor="end" height={50} tick={{ fontSize: 9, fill: "#94A3B8" }} axisLine={false} tickLine={false}
            tickFormatter={(v: string) => v.length > 8 ? `${v.slice(0, 8)}…` : v} />
          <YAxis tickFormatter={(v) => `${(Number(v) / 1e4).toFixed(0)}万`} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
          <Tooltip formatter={fmt} contentStyle={TOOLTIP_STYLE} wrapperStyle={TOOLTIP_WRAPPER} />
          <Legend iconType="circle" iconSize={8} />
          {(pivoted?.platforms ?? []).map((p, i) => (<Bar key={p} dataKey={p} fill={COLORS[i % COLORS.length]} />))}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
