"use client";

import useSWR from "swr";
import { BarChart3, Download } from "lucide-react";
import { KpiCards } from "@/components/kpi-cards";
import { DocLink } from "@/components/doc-link";
import { CityChart, HardSkillChart, OccupationChart, PlatformChart, SoftSkillChart, TrendsChart } from "@/components/charts";
import { DistributionsResponse, fetcher, Metrics, TrendsResponse } from "@/lib/api";

export default function OverviewPage() {
  const metrics = useSWR<Metrics>("/api/overview/metrics", fetcher);
  const trends = useSWR<TrendsResponse>("/api/overview/trends", fetcher);
  const dist = useSWR<DistributionsResponse>("/api/overview/distributions", fetcher);

  return (
    <div className="flex flex-1 flex-col">
      <div className="bg-gradient-to-br from-blue-50 via-white to-indigo-50 px-4 py-6 lg:px-8 lg:py-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-100 p-2">
              <BarChart3 className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-800">总览仪表盘</h1>
              <p className="mt-1 text-sm text-slate-500">
                {metrics.data
                  ? `共收录 ${metrics.data.total_jobs.toLocaleString()} 条招聘记录，覆盖 ${metrics.data.platform_count} 个平台、${metrics.data.city_count} 个城市`
                  : "加载中…"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <DocLink slug="overview" />
            <a href="/api/report/overview"
              className="flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 shadow-sm transition-all hover:bg-slate-50 hover:text-slate-800 hover:shadow">
              <Download className="h-4 w-4" />导出报告
            </a>
          </div>
        </div>
      </div>
      <div className="bg-slate-50 p-4 lg:p-6">
        <KpiCards data={metrics.data} error={metrics.error} />
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <PlatformChart data={dist.data?.platform} error={dist.error} />
          <TrendsChart data={trends.data?.points} error={trends.error} />
          <CityChart data={dist.data?.city_top15} error={dist.error} />
          <OccupationChart data={dist.data?.occupation_major} error={dist.error} />
          <HardSkillChart data={dist.data?.hard_skill_top15} error={dist.error} />
          <SoftSkillChart data={dist.data?.soft_skill_dimension} error={dist.error} />
        </div>
      </div>
    </div>
  );
}
