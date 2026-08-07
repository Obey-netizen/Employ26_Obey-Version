"use client";

import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard, COLORS } from "@/components/charts";
import { DistributionItem, TrendPoint } from "@/lib/api";

const TS = { borderRadius: "8px", border: "1px solid #E2E8F0", background: "#fff", boxShadow: "0 10px 25px -5px rgba(0,0,0,0.1),0 4px 10px -6px rgba(0,0,0,0.1)", padding: "8px 12px", fontSize: "13px" };
const TW = { zIndex: 100 };
function fmt(v: unknown) { const n = Number(v); return n >= 1e4 ? `${(n / 1e4).toFixed(1)}万` : n.toLocaleString(); }

function HBar({ data, color, labelWidth = 140, truncateAt }: { data?: DistributionItem[]; color: string; labelWidth?: number; truncateAt?: number }) {
  const sorted = data ? [...data].sort((a, b) => a.value - b.value) : undefined;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={sorted} layout="vertical" margin={{ top: 2, right: 20, bottom: 2, left: labelWidth + 5 }}>
        <defs><linearGradient id={`g-j-${color.replace("#","")}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor={color} stopOpacity={0.7}/><stop offset="100%" stopColor={color} stopOpacity={1}/></linearGradient></defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false}/>
        <XAxis type="number" tickFormatter={fmt} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false}/>
        <YAxis type="category" dataKey="label" width={labelWidth > 100 ? 80 : labelWidth} interval={0} tick={{ fontSize: 10, fill: "#475569" }} axisLine={false} tickLine={false}
          tickFormatter={truncateAt ? (v: string) => v.length > 6 ? `${v.slice(0, truncateAt)}…` : v : undefined}/>
        <Tooltip formatter={fmt} contentStyle={TS} wrapperStyle={TW}/>
        <Bar dataKey="value" fill={`url(#g-j-${color.replace("#","")})`} radius={[0, 6, 6, 0]}/>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function JobsPlatformChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (
    <ChartCard title="各平台招聘分布" data={data} error={error}>
      <PieChart><Pie data={data} dataKey="value" nameKey="label" cx="50%" cy="50%" outerRadius={90} paddingAngle={2} label>
        {(data ?? []).map((_, i) => (<Cell key={i} fill={COLORS[i % COLORS.length]} stroke="#fff" strokeWidth={2}/>))}
      </Pie><Tooltip formatter={fmt} contentStyle={TS} wrapperStyle={TW}/><Legend iconType="circle" iconSize={8}/></PieChart>
    </ChartCard>
  );
}

export function JobsTrendsChart({ data, error }: { data?: TrendPoint[]; error?: unknown }) {
  return (
    <ChartCard title="招聘趋势（按月）" data={data} error={error}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0"/>
        <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false}/>
        <YAxis tickFormatter={fmt} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false}/>
        <Tooltip formatter={fmt} contentStyle={TS} wrapperStyle={TW}/>
        <Line type="monotone" dataKey="value" stroke="#3B82F6" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: "#1E40AF" }}/>
      </LineChart>
    </ChartCard>
  );
}

export function JobsCityChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (<ChartCard title="城市招聘 Top 15" data={data} error={error}><HBar data={data} color={COLORS[1]} labelWidth={80}/></ChartCard>);
}
export function JobsIndustryChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (<ChartCard title="公司行业 Top 15" data={data} error={error}><HBar data={data} color={COLORS[3]} labelWidth={180} truncateAt={13}/></ChartCard>);
}
export function JobsEducationChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (<ChartCard title="学历要求分布" data={data} error={error}><HBar data={data} color="#F97316" labelWidth={100}/></ChartCard>);
}
export function JobsExperienceChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (<ChartCard title="经验要求分布" data={data} error={error}><HBar data={data} color="#06B6D4" labelWidth={100}/></ChartCard>);
}
export function JobsCompanySizeChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (<ChartCard title="公司规模分布" data={data} error={error}><HBar data={data} color="#EC4899" labelWidth={100}/></ChartCard>);
}
