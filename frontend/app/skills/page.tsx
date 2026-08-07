"use client";

import useSWR from "swr";
import { Sparkles } from "lucide-react";
import { ReportButton } from "@/components/report-button";
import { DocLink } from "@/components/doc-link";
import { SkillHardTopChart, SkillHardCategoryChart, SkillHardByMajorChart, SkillHardByCityChart, SkillHardCountChart, SkillSoftTopChart, SkillSoftDimensionChart, SkillSoftByMajorChart, SkillSoftCountChart } from "@/components/skills-charts";
import { fetcher, SkillsDistributionsResponse } from "@/lib/api";

export default function SkillsPage() {
  const { data, error } = useSWR<SkillsDistributionsResponse>("/api/skills/distributions", fetcher);
  return (
    <div className="flex flex-1 flex-col">
      <div className="bg-gradient-to-br from-amber-50 via-white to-orange-50 px-4 py-6 lg:px-8 lg:py-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-amber-100 p-2">
              <Sparkles className="h-6 w-6 text-amber-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-800">技能需求分析</h1>
              <p className="mt-1 text-sm text-slate-500">
                {data ? `全量 V3 技能抽取 ${data.total_samples.toLocaleString()} 条` : "加载中…"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <DocLink slug="skills" />
            <ReportButton page="skills" />
          </div>
        </div>
      </div>
      <div className="bg-slate-50 p-4 lg:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SkillHardTopChart data={data?.hard_top} error={error} />
          <SkillHardCategoryChart data={data?.hard_category} error={error} />
          <SkillHardByMajorChart data={data?.hard_by_major} error={error} />
          <SkillHardByCityChart data={data?.hard_by_city} error={error} />
          <SkillHardCountChart data={data?.hard_count_hist} error={error} />
          <SkillSoftTopChart data={data?.soft_top} error={error} />
          <SkillSoftDimensionChart data={data?.soft_dimension} error={error} />
          <SkillSoftByMajorChart data={data?.soft_by_major} error={error} />
          <SkillSoftCountChart data={data?.soft_count_hist} error={error} />
        </div>
      </div>
    </div>
  );
}
