"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { PieLabelRenderProps } from "recharts";
import { DistributionItem, PlatformDisciplineItem, EducationDisciplineItem, CityDisciplineItem } from "@/lib/api";

// ---------------------------------------------------------------------------
// Design tokens
// ---------------------------------------------------------------------------
const COLORS = [
  "#3B82F6", "#F59E0B", "#10B981", "#8B5CF6",
  "#EC4899", "#06B6D4", "#F97316", "#6366F1",
  "#14B8A6", "#E11D48", "#84CC16", "#0EA5E9",
  "#1E40AF",
];

const TOOLTIP_STYLE = {
  borderRadius: "6px",
  border: "1px solid #E2E8F0",
  background: "#fff",
  boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
  padding: "6px 10px",
  fontSize: "12px",
  lineHeight: "1.4",
  maxWidth: "200px",
  whiteSpace: "nowrap" as const,
};

function fmt(n: unknown) {
  const v = Number(n);
  if (v >= 1e4) return `${(v / 1e4).toFixed(1)}万`;
  return v.toLocaleString();
}

// ---------------------------------------------------------------------------
// Chart wrapper — adds subtitle + consistent shell
// ---------------------------------------------------------------------------
function InsightCard({
  title,
  subtitle,
  data,
  error,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  data?: unknown[];
  error?: unknown;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-xl border border-slate-200 bg-white shadow-sm ${className ?? ""}`}>
      <div className="border-b border-slate-100 px-5 py-3">
        <h3 className="text-sm font-semibold text-slate-700">{title}</h3>
        {subtitle && (
          <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>
        )}
      </div>
      <div className="h-80 sm:h-72 p-3 sm:p-4">
        {error ? (
          <div className="flex h-full items-center justify-center text-sm text-red-500">
            数据加载失败
          </div>
        ) : !data ? (
          <div className="h-full w-full animate-pulse rounded-lg bg-slate-100" />
        ) : data.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">
            暂无数据
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pie helpers — merge small slices
// ---------------------------------------------------------------------------
const PIE_MIN_PERCENT = 0.03;

function prepareDonutData(data: DistributionItem[] | undefined) {
  if (!data?.length) return undefined;
  const total = data.reduce((s, d) => s + d.value, 0);
  const main: DistributionItem[] = [];
  let otherValue = 0;
  for (const d of data) {
    if (d.value / total < PIE_MIN_PERCENT) {
      otherValue += d.value;
    } else {
      main.push(d);
    }
  }
  if (otherValue > 0) {
    main.push({ label: "其他", value: otherValue });
  }
  return { items: main, total };
}

function pieLabelLine({ cx = 0, cy = 0, midAngle = 0, outerRadius = 0, percent = 0, name = "" }: PieLabelRenderProps) {
  const RADIAN = Math.PI / 180;
  const centerX = Number(cx);
  const centerY = Number(cy);
  const r = Number(outerRadius) + 18;
  const x = centerX + r * Math.cos(-Number(midAngle) * RADIAN);
  const y = centerY + r * Math.sin(-Number(midAngle) * RADIAN);
  const pct = Number(percent) * 100;
  if (pct < 3) return null;
  const ta = x > centerX ? "start" : "end";
  const text = String(name);
  const displayName = text.length > 6 ? text.slice(0, 6) + ".." : text;
  return (
    <text x={x} y={y} textAnchor={ta} dominantBaseline="central" fill="#475569" fontSize={10}>
      {`${displayName} ${pct.toFixed(0)}%`}
    </text>
  );
}

// ---------------------------------------------------------------------------
// 图1：学科门类需求分布（环形图）
// ---------------------------------------------------------------------------
export function MajorDisciplineChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  const donut = prepareDonutData(data);
  const subtitle = data?.length
    ? `${data[0].label} 需求最突出（${fmt(data[0].value)} 条），占比 ${((data[0].value / data.reduce((s, d) => s + d.value, 0)) * 100).toFixed(1)}%`
    : undefined;

  return (
    <InsightCard title="学科门类需求分布" subtitle={subtitle} data={donut?.items} error={error}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <defs>
            {COLORS.map((c, i) => (
              <linearGradient key={i} id={`donut-grad-${i}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={c} stopOpacity={0.9} />
                <stop offset="100%" stopColor={c} stopOpacity={0.7} />
              </linearGradient>
            ))}
          </defs>
          <Pie
            data={donut?.items}
            dataKey="value"
            nameKey="label"
            cx="50%"
            cy="50%"
            innerRadius={52}
            outerRadius={88}
            paddingAngle={1.5}
            label={pieLabelLine}
            labelLine
          >
            {donut?.items.map((_, i) => (
              <Cell key={i} fill={`url(#donut-grad-${i})`} stroke="#fff" strokeWidth={2} />
            ))}
          </Pie>
          <Tooltip formatter={fmt} contentStyle={TOOLTIP_STYLE} wrapperStyle={{ zIndex: 100, pointerEvents: "none" }} />
        </PieChart>
      </ResponsiveContainer>
    </InsightCard>
  );
}

// ---------------------------------------------------------------------------
// Horizontal bar helpers
// ---------------------------------------------------------------------------
function barMargin(w: number) {
  return { top: 2, right: 20, bottom: 2, left: w };
}

function HorizontalBarChart({
  data,
  marginLeft,
  color,
  tickCount,
}: {
  data?: DistributionItem[];
  marginLeft: number;
  color: string;
  tickCount?: number;
}) {
  const sorted = data ? [...data].sort((a, b) => a.value - b.value) : undefined;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={sorted} layout="vertical" margin={barMargin(marginLeft)}>
        <defs>
          <linearGradient id={`hbar-${color}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={color} stopOpacity={0.7} />
            <stop offset="100%" stopColor={color} stopOpacity={1} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
        <XAxis
          type="number"
          tickFormatter={fmt}
          tick={{ fontSize: 11, fill: "#94A3B8" }}
          axisLine={false}
          tickLine={false}
          tickCount={tickCount}
        />
        <YAxis
          type="category"
          dataKey="label"
          width={marginLeft > 100 ? 80 : marginLeft - 5}
          tick={{ fontSize: 10, fill: "#475569" }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip formatter={fmt} contentStyle={TOOLTIP_STYLE} wrapperStyle={{ zIndex: 100, pointerEvents: "none" }} />
        <Bar dataKey="value" fill={`url(#hbar-${color})`} radius={[0, 6, 6, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

// ---------------------------------------------------------------------------
// 图2：专业类别 Top 15
// ---------------------------------------------------------------------------
export function MajorCategoryChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  const subtitle = data?.length
    ? `${data[0].label} 以 ${fmt(data[0].value)} 条居首，前 3 合计占比 ${((data.slice(0, 3).reduce((s, d) => s + d.value, 0) / data.reduce((s, d) => s + d.value, 0)) * 100).toFixed(0)}%`
    : undefined;

  return (
    <InsightCard title="专业类别 Top 15" subtitle={subtitle} data={data} error={error}>
      <HorizontalBarChart data={data} marginLeft={100} color={COLORS[0]} />
    </InsightCard>
  );
}

// ---------------------------------------------------------------------------
// 图3：本科专业 Top 15
// ---------------------------------------------------------------------------
export function MajorNameChart({ data, error }: { data?: DistributionItem[]; error?: unknown }) {
  const subtitle = data?.length
    ? `需求量最大的是 ${data[0].label}（${fmt(data[0].value)} 条）`
    : undefined;

  return (
    <InsightCard title="本科专业 Top 15" subtitle={subtitle} data={data} error={error}>
      <HorizontalBarChart data={data} marginLeft={130} color={COLORS[3]} />
    </InsightCard>
  );
}

// ---------------------------------------------------------------------------
// 图4：平台 × 学科门类
// ---------------------------------------------------------------------------
export function MajorPlatformChart({ data, error }: { data?: PlatformDisciplineItem[]; error?: unknown }) {
  const pivot = () => {
    if (!data) return [];
    const platforms = [...new Set(data.map((d) => d.platform))];
    const disciplines = [...new Set(data.map((d) => d.discipline))];
    return platforms.map((p) => {
      const row: Record<string, string | number> = { platform: p };
      for (const disc of disciplines) {
        const item = data.find((d) => d.platform === p && d.discipline === disc);
        row[disc] = item?.value ?? 0;
      }
      return row;
    });
  };

  const disciplines = [...new Set(data?.map((d) => d.discipline) ?? [])];
  const subtitle = disciplines.length
    ? `${disciplines.length} 个学科门类 × ${[...new Set(data?.map((d) => d.platform) ?? [])].length} 个平台交叉分布`
    : undefined;

  return (
    <InsightCard title="平台 × 学科门类" subtitle={subtitle} data={data} error={error}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={pivot()}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="platform" tick={{ fontSize: 10, fill: "#475569" }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(v) => `${(Number(v) / 1e4).toFixed(0)}万`} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
          <Tooltip formatter={fmt} contentStyle={TOOLTIP_STYLE} wrapperStyle={{ zIndex: 100, pointerEvents: "none" }} />
          <Legend iconType="circle" iconSize={8} formatter={(v) => <span className="text-xs text-slate-600">{v}</span>} />
          {disciplines.map((disc, i) => (
            <Bar key={disc} dataKey={disc} stackId="a" fill={COLORS[i % COLORS.length]} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </InsightCard>
  );
}

// ---------------------------------------------------------------------------
// 图5：学科门类 × 学历要求
// ---------------------------------------------------------------------------
export function MajorEducationChart({ data, error }: { data?: EducationDisciplineItem[]; error?: unknown }) {
  const pivot = () => {
    if (!data) return [];
    const discs = [...new Set(data.map((d) => d.discipline))];
    const edus = [...new Set(data.map((d) => d.education))];
    return discs.map((disc) => {
      const row: Record<string, string | number> = { discipline: disc };
      for (const edu of edus) {
        const item = data.find((d) => d.discipline === disc && d.education === edu);
        row[edu] = item?.value ?? 0;
      }
      return row;
    });
  };

  const edus = [...new Set(data?.map((d) => d.education) ?? [])];
  const subtitle = edus.length
    ? `${edus.length} 种学历要求 × ${[...new Set(data?.map((d) => d.discipline) ?? [])].length} 个学科交叉分析`
    : undefined;

  return (
    <InsightCard title="学科门类 × 学历要求" subtitle={subtitle} data={data} error={error}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={pivot()}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="discipline" tick={{ fontSize: 10, fill: "#475569" }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(v) => `${(Number(v) / 1e4).toFixed(0)}万`} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
          <Tooltip formatter={fmt} contentStyle={TOOLTIP_STYLE} wrapperStyle={{ zIndex: 100, pointerEvents: "none" }} />
          <Legend iconType="circle" iconSize={8} formatter={(v) => <span className="text-xs text-slate-600">{v}</span>} />
          {edus.map((edu, i) => (
            <Bar key={edu} dataKey={edu} fill={COLORS[i % COLORS.length]} radius={[4, 4, 0, 0]} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </InsightCard>
  );
}

// ---------------------------------------------------------------------------
// 图6：学科门类 × 城市（内嵌图表）
// ---------------------------------------------------------------------------
export function MajorCityChart({
  data,
  selectedDiscipline,
  error,
}: {
  data?: CityDisciplineItem[];
  selectedDiscipline: string;
  error?: unknown;
}) {
  const filtered = data
    ?.filter((d) => d.discipline === selectedDiscipline)
    .sort((a, b) => b.value - a.value)
    .slice(0, 10)
    .reverse();

  if (error) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-red-500">
        数据加载失败
      </div>
    );
  }
  if (!data) {
    return <div className="h-full w-full animate-pulse rounded-lg bg-slate-100" />;
  }
  if (!filtered?.length) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-400">
        暂无数据
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={filtered} layout="vertical" margin={{ top: 0, right: 20, bottom: 0, left: 70 }}>
        <defs>
          <linearGradient id="hbar-city" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={COLORS[2]} stopOpacity={0.7} />
            <stop offset="100%" stopColor={COLORS[2]} stopOpacity={1} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
        <XAxis type="number" tickFormatter={fmt} tick={{ fontSize: 11, fill: "#94A3B8" }} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="label" width={65} tick={{ fontSize: 10, fill: "#475569" }} axisLine={false} tickLine={false} />
        <Tooltip formatter={fmt} contentStyle={TOOLTIP_STYLE} wrapperStyle={{ zIndex: 100, pointerEvents: "none" }} />
        <Bar dataKey="value" fill="url(#hbar-city)" radius={[0, 6, 6, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

// re-export
export type { DistributionItem };
