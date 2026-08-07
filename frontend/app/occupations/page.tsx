"use client";

import useSWR from "swr";
import { TrendingUp, CheckCircle2, AlertTriangle, ShieldCheck } from "lucide-react";
import { ReportButton } from "@/components/report-button";
import { DocLink } from "@/components/doc-link";
import { OccMajorChart, OccMediumChart, OccMinorChart, OccDetailChart, OccMatchRateChart, OccScoreHistChart, OccPlatformStructureChart } from "@/components/occupations-charts";
import { fetcher, OccupationsDistributionsResponse } from "@/lib/api";

export default function OccupationsPage() {
  const { data, error } = useSWR<OccupationsDistributionsResponse>("/api/occupations/distributions", fetcher);
  const total = data?.match_rate.reduce((s, it) => s + it.value, 0);
  const high = data?.match_rate.find((it) => it.label === "高置信度")?.value;
  const medium = data?.match_rate.find((it) => it.label === "中置信度")?.value;
  const low = data?.match_rate.find((it) => it.label === "低置信度")?.value;

  return (
    <div className="flex flex-1 flex-col">
      <div className="bg-gradient-to-br from-purple-50 via-white to-violet-50 px-4 py-6 lg:px-8 lg:py-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-purple-100 p-2">
              <ShieldCheck className="h-6 w-6 text-purple-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-800">职业匹配分析</h1>
              <p className="mt-1 text-sm text-slate-500">
                {total !== undefined ? `全量 ${total.toLocaleString()} 条职业匹配记录，覆盖 8 个职业大类` : "加载中…"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <DocLink slug="occupations" />
            <ReportButton page="occupations" />
          </div>
        </div>
        {data && (
          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { label: "总匹配数", value: total, icon: CheckCircle2, color: "text-green-600 bg-green-50" },
              { label: "高置信度", value: high, icon: ShieldCheck, color: "text-blue-600 bg-blue-50" },
              { label: "中置信度", value: medium, icon: TrendingUp, color: "text-amber-600 bg-amber-50" },
              { label: "低置信度", value: low, icon: AlertTriangle, color: "text-red-600 bg-red-50" },
            ].map(({ label, value, icon: Icon, color }) => (
              <div key={label} className="cursor-pointer rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:border-slate-300 hover:shadow-md">
                <div className="flex items-center gap-2">
                  <div className={`rounded-md p-1.5 ${color}`}><Icon className="h-3.5 w-3.5" /></div>
                  <p className="text-xs font-medium text-slate-500">{label}</p>
                </div>
                <p className="mt-2 text-2xl font-bold tabular-nums text-slate-800">{value?.toLocaleString() ?? "—"}</p>
                {total && <p className="mt-0.5 text-xs text-slate-400">{((value! / total) * 100).toFixed(1)}%</p>}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="bg-slate-50 p-4 lg:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <OccMajorChart data={data?.major} error={error} />
          <OccMatchRateChart data={data?.match_rate} error={error} />
          <OccMediumChart data={data?.medium_top} error={error} />
          <OccMinorChart data={data?.minor_top} error={error} />
          <OccDetailChart data={data?.detail_top} error={error} />
          <OccScoreHistChart data={data?.score_hist} error={error} />
          <OccPlatformStructureChart data={data?.platform_structure} error={error} />
        </div>
      </div>
    </div>
  );
}
