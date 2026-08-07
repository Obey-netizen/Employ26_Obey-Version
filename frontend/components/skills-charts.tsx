"use client";

import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard, COLORS } from "@/components/charts";
import { CityBreakdownItem, DistributionItem, MajorBreakdownItem } from "@/lib/api";

const TOOLTIP_STYLE = { borderRadius: "8px", border: "1px solid #E2E8F0", background: "#fff", boxShadow: "0 10px 25px -5px rgba(0,0,0,0.1),0 4px 10px -6px rgba(0,0,0,0.1)", padding: "8px 12px", fontSize: "13px" };
const TWRAP = { zIndex: 100 };
function fmt(v: unknown) { const n = Number(v); return n >= 1e4 ? `${(n / 1e4).toFixed(1)}万` : n.toLocaleString(); }

function HBar({ data, color, truncateAt, ml = 150 }: { data?: DistributionItem[]; color: string; truncateAt?: number; ml?: number }) {
  const sorted = data ? [...data].sort((a, b) => a.value - b.value) : undefined;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={sorted} layout="vertical" margin={{ top: 2, right: 20, bottom: 2, left: ml }}>
        <defs><linearGradient id={`g-sk-${color.replace("#","")}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor={color} stopOpacity={0.7}/><stop offset="100%" stopColor={color} stopOpacity={1}/></linearGradient></defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false}/>
        <XAxis type="number" tickFormatter={fmt} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false}/>
        <YAxis type="category" dataKey="label" width={ml > 100 ? 80 : ml - 5} interval={0} tick={{ fontSize: 10, fill: "#475569" }} axisLine={false} tickLine={false}
          tickFormatter={truncateAt ? (v: string) => v.length > 6 ? `${v.slice(0, truncateAt)}…` : v : undefined}/>
        <Tooltip formatter={fmt} contentStyle={TOOLTIP_STYLE} wrapperStyle={TWRAP}/>
        <Bar dataKey="value" fill={`url(#g-sk-${color.replace("#","")})`} radius={[0, 6, 6, 0]}/>
      </BarChart>
    </ResponsiveContainer>
  );
}

function PieDist({ data }: { data?: DistributionItem[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart><Pie data={data} dataKey="value" nameKey="label" cx="50%" cy="50%" outerRadius={90} paddingAngle={2}
        label={(({ name, percent }: Record<string, unknown>) => `${(name as string).length > 5 ? (name as string).slice(0,5)+".." : name} ${((Number(percent))*100).toFixed(0)}%`) as any}>
        {(data ?? []).map((_, i) => (<Cell key={i} fill={COLORS[i % COLORS.length]} stroke="#fff" strokeWidth={2}/>))}
      </Pie><Tooltip formatter={fmt} contentStyle={TOOLTIP_STYLE} wrapperStyle={TWRAP}/><Legend iconType="circle" iconSize={8}/></PieChart>
    </ResponsiveContainer>
  );
}

function CountHist({ data, color }: { data?: DistributionItem[]; color: string }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false}/>
        <XAxis dataKey="label" interval={0} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false}/>
        <YAxis tickFormatter={fmt} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false}/>
        <Tooltip formatter={fmt} contentStyle={TOOLTIP_STYLE} wrapperStyle={TWRAP}/>
        <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]}/>
      </BarChart>
    </ResponsiveContainer>
  );
}

function pivotBreakdown<T extends { series: string; value: number }>(rows: T[], groupKey: keyof T) {
  const seriesKeys = Array.from(new Set(rows.map((r) => r.series)));
  const byGroup = new Map<string, Record<string, string | number>>();
  for (const r of rows) {
    const g = String(r[groupKey]);
    let entry = byGroup.get(g);
    if (!entry) { entry = { group: g }; byGroup.set(g, entry); }
    entry[r.series] = r.value;
  }
  const data = Array.from(byGroup.values()).map((entry) => { for (const k of seriesKeys) if (entry[k] === undefined) entry[k] = 0; return entry; });
  return { data, seriesKeys };
}

function StackedBreakdown<T extends { series: string; value: number }>({ rows, groupKey }: { rows?: T[]; groupKey: keyof T }) {
  const pivoted = rows ? pivotBreakdown(rows, groupKey) : undefined;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={pivoted?.data} margin={{ bottom: 28 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false}/>
        <XAxis dataKey="group" interval={0} angle={-30} textAnchor="end" height={50} tick={{ fontSize: 9, fill: "#94A3B8" }} axisLine={false} tickLine={false}
          tickFormatter={(v: string) => v.length > 8 ? `${v.slice(0, 8)}…` : v}/>
        <YAxis tickFormatter={fmt} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false}/>
        <Tooltip formatter={fmt} contentStyle={TOOLTIP_STYLE} wrapperStyle={TWRAP}/>
        <Legend iconType="circle" iconSize={8}/>
        {(pivoted?.seriesKeys ?? []).map((k, i) => (<Bar key={k} dataKey={k} stackId="a" fill={COLORS[i % COLORS.length]}/>))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SkillHardTopChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (<ChartCard title="硬技能需求 Top 15" data={data} error={error}><HBar data={data} color="#F97316" truncateAt={16}/></ChartCard>);
}
export function SkillHardCategoryChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (<ChartCard title="硬技能类别分布" data={data} error={error}><PieDist data={data}/></ChartCard>);
}
export function SkillHardByMajorChart({ data, error }: { data?: MajorBreakdownItem[]; error?: unknown }) {
  return (<ChartCard title="各职业大类下硬技能类别对比" data={data} error={error}><StackedBreakdown rows={data} groupKey="major"/></ChartCard>);
}
export function SkillHardByCityChart({ data, error }: { data?: CityBreakdownItem[]; error?: unknown }) {
  return (<ChartCard title="各城市硬技能需求对比（Top 8）" data={data} error={error}><StackedBreakdown rows={data} groupKey="city"/></ChartCard>);
}
export function SkillHardCountChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (<ChartCard title="单岗位硬技能数量分布" data={data} error={error}><CountHist data={data} color="#F97316"/></ChartCard>);
}
export function SkillSoftTopChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (<ChartCard title="软技能需求 Top 15" data={data} error={error}><HBar data={data} color="#06B6D4" truncateAt={16}/></ChartCard>);
}
export function SkillSoftDimensionChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (<ChartCard title="软技能大五维度分布" data={data} error={error}><PieDist data={data}/></ChartCard>);
}
export function SkillSoftByMajorChart({ data, error }: { data?: MajorBreakdownItem[]; error?: unknown }) {
  return (<ChartCard title="各职业大类下软技能维度对比" data={data} error={error}><StackedBreakdown rows={data} groupKey="major"/></ChartCard>);
}
export function SkillSoftCountChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (<ChartCard title="单岗位软技能数量分布" data={data} error={error}><CountHist data={data} color="#06B6D4"/></ChartCard>);
}
