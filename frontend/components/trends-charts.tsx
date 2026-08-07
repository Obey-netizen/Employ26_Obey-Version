"use client";

import { useState } from "react";
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend, BarChart, Bar, Cell } from "recharts";
import { ChartCard, COLORS } from "@/components/charts";
import { TrendDataPoint, GrowthItem } from "@/lib/api";

const TS = { borderRadius: "6px", border: "1px solid #E2E8F0", background: "#fff", boxShadow: "0 4px 12px rgba(0,0,0,0.1)", padding: "6px 10px", fontSize: "12px" };
const TW = { zIndex: 100 };
function fmt(v: unknown) { const n = Number(v); return n >= 1e4 ? `${(n / 1e4).toFixed(1)}万` : n.toLocaleString(); }

function topLabels(data: TrendDataPoint[], n: number): string[] {
  const totals: Record<string, number> = {};
  for (const d of data) totals[d.label] = (totals[d.label] || 0) + d.value;
  return Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
}

// ── 专业趋势（搜索 + 联动）──
export function MajorTrendChart({ data, highlight, error }: { data?: TrendDataPoint[]; highlight?: string; error?: unknown }) {
  const top10 = data ? topLabels(data, 10) : [];
  const filtered = data?.filter((d) => top10.includes(d.label) || d.label === highlight) ?? [];
  const periods = [...new Set(filtered.map((d) => d.period))].sort();
  const labels = [...new Set(filtered.map((d) => d.label))];
  const chartData = periods.map((p) => {
    const row: Record<string, string | number> = { period: p };
    for (const l of labels) {
      const item = filtered.find((d) => d.period === p && d.label === l);
      row[l] = item?.value ?? 0;
    }
    return row;
  });

  return (
    <ChartCard title={highlight ? `本科专业趋势 — ${highlight}` : "本科专业年度趋势 Top 10"} data={data} error={error}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis dataKey="period" tick={{ fontSize: 10, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={fmt} tick={{ fontSize: 10, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
          <Tooltip formatter={fmt} contentStyle={TS} wrapperStyle={TW} />
          <Legend iconType="circle" iconSize={8} formatter={(v) => <span className="text-xs">{v}</span>} />
          {labels.map((label, i) => (
            <Line key={label} type="monotone" dataKey={label} stroke={label === highlight ? "#E11D48" : COLORS[i % COLORS.length]}
              strokeWidth={label === highlight ? 3 : 1.5} dot={label === highlight} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

// ── 学历趋势（含占比堆叠）──
export function EduTrendChart({ data, error }: { data?: TrendDataPoint[]; error?: unknown }) {
  const labels = [...new Set(data?.map((d) => d.label) ?? [])];
  const periods = [...new Set(data?.map((d) => d.period) ?? [])].sort();

  // 绝对值数据
  const absData = periods.map((p) => {
    const row: Record<string, string | number> = { period: p };
    let total = 0;
    for (const l of labels) {
      const item = data?.find((d) => d.period === p && d.label === l);
      row[l] = item?.value ?? 0;
      total += (item?.value ?? 0);
    }
    return row;
  });

  // 占比数据
  const pctData = periods.map((p) => {
    const row: Record<string, string | number> = { period: p };
    let total = 0;
    const vals: Record<string, number> = {};
    for (const l of labels) {
      const v = data?.find((d) => d.period === p && d.label === l)?.value ?? 0;
      vals[l] = v;
      total += v;
    }
    for (const l of labels) row[l] = total > 0 ? ((vals[l] / total) * 100).toFixed(1) : "0";
    return row;
  });

  return (
    <ChartCard title="学历需求趋势" data={data} error={error}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={pctData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="period" tick={{ fontSize: 10, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(v) => `${v}%`} domain={[0, 100]} tick={{ fontSize: 10, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
          <Tooltip formatter={(v: unknown) => `${Number(v).toFixed(1)}%`} contentStyle={TS} wrapperStyle={TW} />
          <Legend iconType="circle" iconSize={8} formatter={(v) => <span className="text-xs">{v}</span>} />
          {labels.map((l, i) => (
            <Bar key={l} dataKey={l} stackId="a" fill={COLORS[i % COLORS.length]} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

// ── 职业细类趋势 ──
export function OccTrendChart({ data, error }: { data?: TrendDataPoint[]; error?: unknown }) {
  const top8 = data ? topLabels(data, 8) : [];
  const filtered = data?.filter((d) => top8.includes(d.label)) ?? [];
  const periods = [...new Set(filtered.map((d) => d.period))].sort();
  const labels = [...new Set(filtered.map((d) => d.label))];
  const chartData = periods.map((p) => {
    const row: Record<string, string | number> = { period: p };
    for (const l of labels) {
      const item = filtered.find((d) => d.period === p && d.label === l);
      row[l] = item?.value ?? 0;
    }
    return row;
  });

  return (
    <ChartCard title="职业细类年度趋势 Top 8" data={data} error={error}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis dataKey="period" tick={{ fontSize: 10, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={fmt} tick={{ fontSize: 10, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
          <Tooltip formatter={fmt} contentStyle={TS} wrapperStyle={TW} />
          <Legend iconType="circle" iconSize={8} formatter={(v) => <span className="text-xs">{v}</span>} />
          {top8.map((label, i) => (
            <Line key={label} type="monotone" dataKey={label} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

// ── 专业增长率（可点击联动到趋势）──
export function MajorGrowthChart({ data, error, onSelect }: { data?: GrowthItem[]; error?: unknown; onSelect?: (label: string) => void }) {
  const top = data?.filter((d) => d.growth_pct !== null).sort((a, b) => (b.growth_pct ?? 0) - (a.growth_pct ?? 0)).slice(0, 15) ?? [];
  const bottom = data?.filter((d) => d.growth_pct !== null).sort((a, b) => (a.growth_pct ?? 0) - (b.growth_pct ?? 0)).slice(0, 15) ?? [];
  const combined = [...top, ...bottom.reverse()];

  return (
    <ChartCard title="专业同比增长率 Top/Bottom 15" data={data} error={error}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={combined} layout="vertical" margin={{ left: 130 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 10, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="label" width={125} tick={{ fontSize: 10, fill: "#475569" }} axisLine={false} tickLine={false} />
          <Tooltip formatter={(v: unknown) => `${Number(v).toLocaleString()} 条`} contentStyle={TS} wrapperStyle={TW} />
          {onSelect && (
            <Bar dataKey="curr" radius={[0, 4, 4, 0]} cursor="pointer" onClick={(d: unknown) => { const item = d as GrowthItem; if (item?.label) onSelect(item.label); }}>
              {combined.map((d, i) => (
                <Cell key={i} fill={(d.growth_pct ?? 0) >= 0 ? COLORS[2] : COLORS[5]} />
              ))}
            </Bar>
          )}
          {!onSelect && (
            <Bar dataKey="curr" radius={[0, 4, 4, 0]}>
              {combined.map((d, i) => (
                <Cell key={i} fill={(d.growth_pct ?? 0) >= 0 ? COLORS[2] : COLORS[5]} />
              ))}
            </Bar>
          )}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

// ── 职业细类增长率 ──
export function OccGrowthChart({ data, error }: { data?: GrowthItem[]; error?: unknown }) {
  const top = data?.filter((d) => d.growth_pct !== null).sort((a, b) => (b.growth_pct ?? 0) - (a.growth_pct ?? 0)).slice(0, 15) ?? [];
  const bottom = data?.filter((d) => d.growth_pct !== null).sort((a, b) => (a.growth_pct ?? 0) - (b.growth_pct ?? 0)).slice(0, 15) ?? [];
  const combined = [...top, ...bottom.reverse()];

  return (
    <ChartCard title="职业细类同比增长率 Top/Bottom 15" data={data} error={error}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={combined} layout="vertical" margin={{ left: 150 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 10, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="label" width={145} tick={{ fontSize: 10, fill: "#475569" }} axisLine={false} tickLine={false}
            tickFormatter={(v: string) => v.length > 10 ? v.slice(0, 10) + "…" : v} />
          <Tooltip formatter={(v: unknown) => `${Number(v).toLocaleString()} 条`} contentStyle={TS} wrapperStyle={TW} />
          <Bar dataKey="curr" radius={[0, 4, 4, 0]}>
            {combined.map((d, i) => (
              <Cell key={i} fill={(d.growth_pct ?? 0) >= 0 ? COLORS[2] : COLORS[5]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
