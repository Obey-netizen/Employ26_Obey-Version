"use client";

import { useState } from "react";
import useSWR from "swr";
import { TrendingUp, TrendingDown, BarChart3, Calendar, RotateCcw, ChevronDown } from "lucide-react";
import { ReportButton } from "@/components/report-button";
import { DocLink } from "@/components/doc-link";
import { MajorTrendChart, EduTrendChart, OccTrendChart, MajorGrowthChart, OccGrowthChart } from "@/components/trends-charts";
import { fetcher, TrendAnalysisResponse } from "@/lib/api";

function PeriodSelect({ value, onChange, periods, placeholder }: {
  value: string; onChange: (v: string) => void; periods: string[]; placeholder: string;
}) {
  return (
    <div className="relative">
      <select value={value} onChange={(e) => onChange(e.target.value)}
        className={`appearance-none rounded-lg border px-3 py-2 pr-8 text-sm font-medium outline-none cursor-pointer transition-all
          ${value ? "border-rose-400 bg-rose-50/50 text-rose-700 shadow-sm" : "border-slate-200 bg-white text-slate-400 hover:border-slate-300"}`}>
        <option value="">{placeholder}</option>
        {periods.map((p) => (<option key={p} value={p}>{p}</option>))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
    </div>
  );
}

export default function TrendsPage() {
  const [granularity, setGranularity] = useState("year");
  const [growthMode, setGrowthMode] = useState("year");
  const [highlightMajor, setHighlightMajor] = useState<string | undefined>();
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const { data: periodsData } = useSWR(`/api/trends/periods?granularity=${granularity}`, fetcher);
  const periods: string[] = (periodsData as { periods: string[] })?.periods ?? [];

  const qs = new URLSearchParams({ granularity, growth_mode: growthMode });
  if (startDate) qs.set("start", startDate);
  if (endDate) qs.set("end", endDate);

  const { data, error } = useSWR<TrendAnalysisResponse>(`/api/trends/data?${qs.toString()}`, fetcher);

  const s = data?.summary;
  const btnBase = "rounded-lg px-3 py-1.5 text-xs font-medium transition-all border";
  const btnActive = "border-slate-800 bg-slate-800 text-white shadow-sm";
  const btnIdle = "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700";

  const placeholder = granularity === "year" ? "起始年" : granularity === "quarter" ? "起始季" : "起始月";

  return (
    <div className="flex flex-1 flex-col">
      {/* Hero + Controls */}
      <div className="bg-gradient-to-br from-rose-50 via-white to-pink-50 px-4 py-6 lg:px-8 lg:py-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-rose-100 p-2">
              <TrendingUp className="h-6 w-6 text-rose-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-800">趋势变化分析</h1>
              <p className="mt-1 text-sm text-slate-500">本科专业、学历要求、职业细类的变化趋势及增长率排名</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <DocLink slug="trends" />
            <ReportButton page="trends" extra={`granularity=${granularity}&growth_mode=${growthMode}`} />
          </div>
        </div>

        {/* Controls */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-400">时间粒度</span>
            {[{ v: "year", label: "年" }, { v: "quarter", label: "季" }, { v: "month", label: "月" }].map(({ v, label }) => (
              <button key={v} onClick={() => { setGranularity(v); setStartDate(""); setEndDate(""); }} className={`${btnBase} ${granularity === v ? btnActive : btnIdle}`}>{label}</button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-400">增长比较</span>
            {[{ v: "year", label: "同比去年" }, { v: "half", label: "半年环比" }].map(({ v, label }) => (
              <button key={v} onClick={() => setGrowthMode(v)} className={`${btnBase} ${growthMode === v ? btnActive : btnIdle}`}>{label}</button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="text-xs text-slate-400">时间范围</span>
            <PeriodSelect value={startDate} onChange={setStartDate} periods={periods} placeholder={placeholder} />
            <span className="text-xs text-slate-400">至</span>
            <PeriodSelect value={endDate} onChange={setEndDate} periods={periods} placeholder={placeholder.replace("起始", "结束")} />
            {(startDate || endDate) && (
              <button onClick={() => { setStartDate(""); setEndDate(""); }}
                className="flex h-10 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-sm text-red-500 transition-all hover:bg-red-50">
                <RotateCcw className="h-3.5 w-3.5" />清除
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="bg-slate-50 p-4 lg:p-6">
        {/* KPI cards */}
        {s && (
          <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
            {[
              { label: "比较区间", value: s.years_label, icon: Calendar },
              { label: "覆盖周期", value: `${s.period_count} 个`, icon: BarChart3 },
              { label: "增长专业数", value: s.growth_up, icon: TrendingUp, color: "text-green-600 bg-green-50 border-green-200" },
              { label: "下降专业数", value: s.growth_down, icon: TrendingDown, color: "text-red-600 bg-red-50 border-red-200" },
            ].map(({ label, value, icon: Icon, color }) => (
              <div key={label} className={`rounded-xl border bg-white p-4 shadow-sm transition-all hover:shadow-md ${color ?? "border-slate-200"}`}>
                <div className="flex items-center gap-2">
                  <Icon className={`h-4 w-4 ${color ? "" : "text-slate-400"}`} />
                  <p className="text-xs font-medium text-slate-500">{label}</p>
                </div>
                <p className="mt-2 text-2xl font-bold tabular-nums text-slate-800">
                  {typeof value === "number" ? value.toLocaleString() : value}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Charts */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <MajorTrendChart data={data?.major_trend} highlight={highlightMajor} error={error} />
          <EduTrendChart data={data?.edu_trend} error={error} />
          <OccTrendChart data={data?.occ_trend} error={error} />
          <MajorGrowthChart data={data?.major_growth} error={error} onSelect={setHighlightMajor} />
          <OccGrowthChart data={data?.occ_growth} error={error} />
        </div>
      </div>
    </div>
  );
}
