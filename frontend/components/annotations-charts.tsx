"use client";

import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard, COLORS } from "@/components/charts";
import { CohortChoiceItem, DistributionItem, SourceBreakdownItem } from "@/lib/api";

const TS = { borderRadius: "8px", border: "1px solid #E2E8F0", background: "#fff", boxShadow: "0 10px 25px -5px rgba(0,0,0,0.1),0 4px 10px -6px rgba(0,0,0,0.1)", padding: "8px 12px", fontSize: "13px" };
const TW = { zIndex: 100 };
function fmt(v: unknown) { const n = Number(v); return n >= 1e4 ? `${(n / 1e4).toFixed(1)}万` : n.toLocaleString(); }

function PieDist({ data }: { data?: DistributionItem[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart><Pie data={data} dataKey="value" nameKey="label" cx="50%" cy="50%" outerRadius={90} paddingAngle={2}
        label={(({ name, percent }: Record<string, unknown>) => `${(name as string).length > 5 ? (name as string).slice(0,5)+".." : name} ${((Number(percent))*100).toFixed(0)}%`) as any}>
        {(data ?? []).map((_, i) => (<Cell key={i} fill={COLORS[i % COLORS.length]} stroke="#fff" strokeWidth={2}/>))}
      </Pie><Tooltip formatter={fmt} contentStyle={TS} wrapperStyle={TW}/><Legend iconType="circle" iconSize={8}/></PieChart>
    </ResponsiveContainer>
  );
}

function HBar({ data, color }: { data?: DistributionItem[]; color: string }) {
  const sorted = data ? [...data].sort((a, b) => a.value - b.value) : undefined;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={sorted} layout="vertical" margin={{ top: 2, right: 20, bottom: 2, left: 72 }}>
        <defs><linearGradient id={`g-ann-${color.replace("#","")}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor={color} stopOpacity={0.7}/><stop offset="100%" stopColor={color} stopOpacity={1}/></linearGradient></defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false}/>
        <XAxis type="number" tickFormatter={fmt} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false}/>
        <YAxis type="category" dataKey="label" width={67} interval={0} tick={{ fontSize: 10, fill: "#475569" }} axisLine={false} tickLine={false}/>
        <Tooltip formatter={fmt} contentStyle={TS} wrapperStyle={TW}/>
        <Bar dataKey="value" fill={`url(#g-ann-${color.replace("#","")})`} radius={[0, 6, 6, 0]}/>
      </BarChart>
    </ResponsiveContainer>
  );
}

function CountBar({ data, color }: { data?: DistributionItem[]; color: string }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false}/>
        <XAxis dataKey="label" interval={0} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false}/>
        <YAxis tickFormatter={fmt} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false}/>
        <Tooltip formatter={fmt} contentStyle={TS} wrapperStyle={TW}/>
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

function BreakdownBars<T extends { series: string; value: number }>({ rows, groupKey, stacked }: { rows?: T[]; groupKey: keyof T; stacked: boolean }) {
  const pivoted = rows ? pivotBreakdown(rows, groupKey) : undefined;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={pivoted?.data} margin={{ bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false}/>
        <XAxis dataKey="group" interval={0} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false}/>
        <YAxis tickFormatter={fmt} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false}/>
        <Tooltip formatter={fmt} contentStyle={TS} wrapperStyle={TW}/>
        <Legend iconType="circle" iconSize={8}/>
        {(pivoted?.seriesKeys ?? []).map((k, i) => (<Bar key={k} dataKey={k} stackId={stacked ? "a" : undefined} fill={COLORS[i % COLORS.length]}/>))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function AnnotationChoiceChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (<ChartCard title="候选选择分布（标注明细）" data={data} error={error}><PieDist data={data}/></ChartCard>);
}
export function AnnotationAnnotatorChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (<ChartCard title="各标注员标注数量" data={data} error={error}><HBar data={data} color="#6366F1"/></ChartCard>);
}
export function AnnotationLeadTimeChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (<ChartCard title="标注耗时分布（末桶含离群值）" data={data} error={error}><CountBar data={data} color="#06B6D4"/></ChartCard>);
}
export function AnnotationSourceChart({ data, error }: { data?: SourceBreakdownItem[]; error?: unknown }) {
  return (<ChartCard title="样本来源分布（任务数 / 标注数）" data={data} error={error}><BreakdownBars rows={data} groupKey="source" stacked={false}/></ChartCard>);
}
export function AnnotationValidationChart({ data, error }: { data?: CohortChoiceItem[]; error?: unknown }) {
  return (<ChartCard title="验证集 vs 主样本集" data={data} error={error}><BreakdownBars rows={data} groupKey="cohort" stacked={true}/></ChartCard>);
}
export function AnnotationCoverageChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (<ChartCard title="任务标注覆盖（无/单/多标注）" data={data} error={error}><CountBar data={data} color="#10B981"/></ChartCard>);
}
