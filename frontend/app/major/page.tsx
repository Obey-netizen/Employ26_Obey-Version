"use client";

import { useState, useMemo } from "react";
import useSWR from "swr";
import { BookOpen, Building2, GraduationCap, Layers, TrendingUp } from "lucide-react";
import { ReportButton } from "@/components/report-button";
import { DocLink } from "@/components/doc-link";
import { MajorDisciplineChart, MajorCategoryChart, MajorNameChart, MajorPlatformChart, MajorEducationChart, MajorCityChart } from "@/components/major-charts";
import { fetcher, MajorMetricsResponse, MajorDistributionsResponse } from "@/lib/api";

export default function MajorPage() {
  const { data: metricsData, error: metricsError } = useSWR<MajorMetricsResponse>("/api/major/metrics", fetcher);
  const { data: distData, error: distError } = useSWR<MajorDistributionsResponse>("/api/major/distributions", fetcher);
  const [selectedDiscipline, setSelectedDiscipline] = useState("工学");
  const disciplines = useMemo(() => [...new Set(distData?.discipline.map((d) => d.label) ?? [])], [distData]);

  const topDiscipline = distData?.discipline[0];
  const topCategory = distData?.category_top15[0];
  const topMajor = distData?.major_top15[0];

  const kpiCards = [
    { label: "专业匹配岗位数", value: metricsData?.total_matched, icon: Building2, color: "text-blue-600 bg-blue-50" },
    { label: "覆盖学科门类", value: metricsData?.discipline_count, icon: BookOpen, color: "text-emerald-600 bg-emerald-50" },
    { label: "覆盖专业类别", value: metricsData?.category_count, icon: Layers, color: "text-amber-600 bg-amber-50" },
    { label: "覆盖本科专业", value: metricsData?.unique_majors, icon: GraduationCap, color: "text-purple-600 bg-purple-50" },
  ];

  return (
    <div className="flex flex-1 flex-col">
      <div className="bg-gradient-to-br from-indigo-50 via-white to-purple-50 px-4 py-6 lg:px-8 lg:py-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-indigo-100 p-2">
              <GraduationCap className="h-6 w-6 text-indigo-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-800">专业需求分析</h1>
              <p className="mt-1 text-sm text-slate-500">
                {metricsData
                  ? `基于 ${metricsData.total_matched.toLocaleString()} 条岗位匹配记录，深度分析高校专业维度下的招聘市场供需结构`
                  : "加载中…"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <DocLink slug="major" />
            <ReportButton page="major" />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
          {kpiCards.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="cursor-pointer rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:border-slate-300 hover:shadow-md">
                <div className="flex items-center gap-2">
                  <div className={`rounded-md p-1.5 ${item.color}`}><Icon className="h-3.5 w-3.5" /></div>
                  <p className="text-xs font-medium text-slate-500">{item.label}</p>
                </div>
                <p className="mt-2 text-2xl font-bold tabular-nums text-slate-800">
                  {metricsError ? "—" : item.value !== undefined ? item.value.toLocaleString() : "…"}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {topDiscipline && topCategory && topMajor && (
        <div className="border-y border-slate-200 bg-white px-4 py-2.5 lg:px-8 lg:py-2.5">
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <TrendingUp className="h-4 w-4 text-indigo-500" />
            <span>需求最大的学科门类是 <strong className="text-slate-800">{topDiscipline.label}</strong>（{topDiscipline.value.toLocaleString()} 条），</span>
            <span>专业类别以 <strong className="text-slate-800">{topCategory.label}</strong> 居首，</span>
            <span>具体专业中 <strong className="text-slate-800">{topMajor.label}</strong> 需求量最大。</span>
          </div>
        </div>
      )}

      <div className="bg-slate-50 p-4 lg:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <MajorDisciplineChart data={distData?.discipline} error={distError} />
          <MajorCategoryChart data={distData?.category_top15} error={distError} />
          <MajorNameChart data={distData?.major_top15} error={distError} />
          <MajorPlatformChart data={distData?.platform} error={distError} />
          <MajorEducationChart data={distData?.education} error={distError} />
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-700">学科门类 × 城市需求</h3>
                <p className="mt-0.5 text-xs text-slate-400">各学科在不同城市的岗位需求分布</p>
              </div>
              <select className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                value={selectedDiscipline} onChange={(e) => setSelectedDiscipline(e.target.value)}>
                {disciplines.map((d) => (<option key={d} value={d}>{d}</option>))}
              </select>
            </div>
            <div className="h-72 p-4">
              <MajorCityChart data={distData?.city} selectedDiscipline={selectedDiscipline} error={distError} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
