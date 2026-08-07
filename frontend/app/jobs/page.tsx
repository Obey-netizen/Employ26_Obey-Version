"use client";

import { useState } from "react";
import useSWR from "swr";
import { BriefcaseBusiness } from "lucide-react";
import { ReportButton } from "@/components/report-button";
import { DocLink } from "@/components/doc-link";
import { JobsFilterBar, JobsFilters, EMPTY_FILTERS } from "@/components/jobs-filter-bar";
import { JobsPlatformChart, JobsTrendsChart, JobsCityChart, JobsIndustryChart, JobsEducationChart, JobsExperienceChart, JobsCompanySizeChart } from "@/components/jobs-charts";
import { fetcher, FilterOptionsResponse, JobsDistributionsResponse, JobsTrendsResponse } from "@/lib/api";

function toQuery(filters: JobsFilters): string {
  const params = new URLSearchParams();
  (Object.keys(filters) as (keyof JobsFilters)[]).forEach((k) => { if (filters[k]) params.set(k, filters[k]); });
  return params.toString();
}

export default function JobsPage() {
  const [filters, setFilters] = useState<JobsFilters>(EMPTY_FILTERS);
  const qs = toQuery(filters);
  const suffix = qs ? `?${qs}` : "";
  const { data: options } = useSWR<FilterOptionsResponse>("/api/jobs/filter-options", fetcher);
  const { data: dist, error: distError } = useSWR<JobsDistributionsResponse>(`/api/jobs/distributions${suffix}`, fetcher);
  const { data: trends, error: trendsError } = useSWR<JobsTrendsResponse>(`/api/jobs/trends${suffix}`, fetcher);

  return (
    <div className="flex flex-1 flex-col">
      <div className="bg-gradient-to-br from-cyan-50 via-white to-sky-50 px-4 py-6 lg:px-8 lg:py-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-cyan-100 p-2">
              <BriefcaseBusiness className="h-6 w-6 text-cyan-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-800">招聘数据分析</h1>
              <p className="mt-1 text-sm text-slate-500">
                筛选结果：{dist ? dist.total_filtered.toLocaleString() : "—"} 条
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <DocLink slug="jobs" />
            <ReportButton page="jobs" />
          </div>
        </div>
      </div>
      <div className="bg-slate-50 p-4 lg:p-6">
        <JobsFilterBar filters={filters} options={options} onChange={setFilters} onReset={() => setFilters(EMPTY_FILTERS)} />
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <JobsPlatformChart data={dist?.platform} error={distError} />
          <JobsTrendsChart data={trends?.points} error={trendsError} />
          <JobsCityChart data={dist?.city_top} error={distError} />
          <JobsIndustryChart data={dist?.industry_top} error={distError} />
          <JobsEducationChart data={dist?.education} error={distError} />
          <JobsExperienceChart data={dist?.experience} error={distError} />
          <JobsCompanySizeChart data={dist?.company_size} error={distError} />
        </div>
      </div>
    </div>
  );
}
