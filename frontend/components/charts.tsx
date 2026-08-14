"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiRequestError, DistributionItem, TrendPoint } from "@/lib/api";

// ---------------------------------------------------------------------------
// Design tokens
// ---------------------------------------------------------------------------
export const COLORS = [
  "#356555", "#A85F43", "#829384", "#6D8791",
  "#9C6B5A", "#718B78", "#B08A62", "#5E7770",
  "#8D967D", "#9C3F32",
];

const TOOLTIP_STYLE = {
  borderRadius: "6px",
  border: "1px solid #D8D8CF",
  background: "#FBFAF7",
  boxShadow: "0 12px 28px rgba(32,35,31,0.12)",
  padding: "8px 12px",
  fontSize: "13px",
};

const TOOLTIP_WRAPPER = { zIndex: 100 };

function fmt(v: unknown) {
  const n = Number(v);
  if (n >= 1e4) return `${(n / 1e4).toFixed(1)}万`;
  return n.toLocaleString();
}

// ---------------------------------------------------------------------------
// Enhanced ChartCard — consistent shell for all dashboard charts
// ---------------------------------------------------------------------------
export function ChartCard({
  title,
  subtitle,
  data,
  error,
  children,
}: {
  title: string;
  subtitle?: string;
  data?: unknown[];
  error?: unknown;
  children: React.ReactNode;
}) {
  return (
    <div className="studio-chart-card">
      <div className="studio-chart-card-header">
        <h3>{title}</h3>
        {subtitle && (
          <p>{subtitle}</p>
        )}
      </div>
      <div className="h-80 sm:h-72 p-3 sm:p-4">
        {error ? (
          <div className="studio-chart-state studio-chart-state-error" role="alert">
            <strong>{error instanceof ApiRequestError ? error.message : "数据加载失败"}</strong>
            <button type="button" className="text-link studio-chart-retry" onClick={() => window.location.reload()}>
              重新加载
            </button>
          </div>
        ) : !data ? (
          <Skeleton className="h-full w-full" />
        ) : data.length === 0 ? (
          <div className="studio-chart-state">
            暂无数据
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {children as React.ReactElement}
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Horizontal bar helper
// ---------------------------------------------------------------------------
function HBar({
  data,
  color,
  truncateAt,
}: {
  data?: DistributionItem[];
  color: string;
  truncateAt?: number;
}) {
  // Mobile: show top 10, desktop show all
  const sorted = data ? [...data].sort((a, b) => a.value - b.value) : undefined;
  const display = sorted && sorted.length > 10 ? sorted.slice(-10) : sorted;
  const maxLabelLen = truncateAt ?? 6;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={display} layout="vertical" margin={{ top: 2, right: 10, bottom: 2, left: 0 }} barSize={14}>
        <defs>
          <linearGradient id={`g-hbar-${color.replace("#", "")}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={color} stopOpacity={0.7} />
            <stop offset="100%" stopColor={color} stopOpacity={1} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
        <XAxis type="number" tickFormatter={fmt} tick={{ fontSize: 10, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
        <YAxis
          type="category" dataKey="label" width={80} interval={0}
          tick={{ fontSize: 10, fill: "#475569" }} axisLine={false} tickLine={false}
          tickFormatter={(v: string) => v.length > maxLabelLen ? `${v.slice(0, maxLabelLen)}…` : v}
        />
        <Tooltip formatter={fmt} contentStyle={TOOLTIP_STYLE} wrapperStyle={TOOLTIP_WRAPPER} />
        <Bar dataKey="value" fill={`url(#g-hbar-${color.replace("#", "")})`} radius={[0, 6, 6, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

// ---------------------------------------------------------------------------
// Overview page charts
// ---------------------------------------------------------------------------
export function PlatformChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (
    <ChartCard title="各平台招聘分布" data={data} error={error}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="label" cx="50%" cy="50%" outerRadius={90} paddingAngle={2}
          label={({ name, percent }) => {
            const n = String(name ?? "");
            const short = n.length > 5 ? n.slice(0, 5) + ".." : n;
            return `${short} ${((Number(percent)) * 100).toFixed(0)}%`;
          }}>
          {(data ?? []).map((_, i) => (<Cell key={i} fill={COLORS[i % COLORS.length]} stroke="#fff" strokeWidth={2} />))}
        </Pie>
        <Tooltip formatter={fmt} contentStyle={TOOLTIP_STYLE} wrapperStyle={TOOLTIP_WRAPPER} />
        <Legend iconType="circle" iconSize={8} />
      </PieChart>
    </ChartCard>
  );
}

export function TrendsChart({ data, error }: { data?: TrendPoint[]; error?: unknown }) {
  return (
    <ChartCard title="招聘趋势（按月）" data={data} error={error}>
      <LineChart data={data}>
        <defs>
          <linearGradient id="g-trend" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.15} />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
        <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={fmt} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
        <Tooltip formatter={fmt} contentStyle={TOOLTIP_STYLE} wrapperStyle={TOOLTIP_WRAPPER} />
        <Line type="monotone" dataKey="value" stroke="#3B82F6" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: "#1E40AF" }} />
      </LineChart>
    </ChartCard>
  );
}

export function CityChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (
    <ChartCard title="城市招聘 Top 15" data={data} error={error}>
      <HBar data={data} color={COLORS[1]} />
    </ChartCard>
  );
}

export function OccupationChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (
    <ChartCard title="职业大类分布" data={data} error={error}>
      <HBar data={data} color={COLORS[3]} truncateAt={13} />
    </ChartCard>
  );
}

export function HardSkillChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (
    <ChartCard title="硬技能需求 Top 15" data={data} error={error}>
      <HBar data={data} color={COLORS[4]} />
    </ChartCard>
  );
}

export function SoftSkillChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  return (
    <ChartCard title="软技能维度分布（大五）" data={data} error={error}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="label" cx="50%" cy="50%" outerRadius={90} paddingAngle={2}
          label={({ name, percent }) => {
            const n = String(name ?? "");
            const short = n.length > 5 ? n.slice(0, 5) + ".." : n;
            return `${short} ${((Number(percent)) * 100).toFixed(0)}%`;
          }}>
          {(data ?? []).map((_, i) => (<Cell key={i} fill={COLORS[i % COLORS.length]} stroke="#fff" strokeWidth={2} />))}
        </Pie>
        <Tooltip formatter={fmt} contentStyle={TOOLTIP_STYLE} wrapperStyle={TOOLTIP_WRAPPER} />
        <Legend iconType="circle" iconSize={8} />
      </PieChart>
    </ChartCard>
  );
}
