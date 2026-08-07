"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { Database, Globe, Briefcase, FileText, Sparkles, CheckCircle2, ClipboardList } from "lucide-react";
import { Metrics } from "@/lib/api";

const KPI_ITEMS: { key: keyof Metrics; label: string; icon: typeof Database }[] = [
  { key: "total_jobs", label: "招聘记录总数", icon: Database },
  { key: "platform_count", label: "平台数量", icon: Globe },
  { key: "city_count", label: "覆盖城市数量", icon: Globe },
  { key: "job_title_count", label: "岗位数量", icon: Briefcase },
  { key: "parsed_count", label: "已解析描述数量", icon: FileText },
  { key: "skill_count", label: "技能抽取样本数", icon: Sparkles },
  { key: "match_count", label: "已完成职业匹配数量", icon: CheckCircle2 },
  { key: "annotation_task_count", label: "标注任务数量", icon: ClipboardList },
];

export function KpiCards({ data, error }: { data?: Metrics; error?: unknown }) {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {KPI_ITEMS.map(({ key, label, icon: Icon }) => (
        <div key={key} className="group cursor-pointer rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all duration-200 hover:border-slate-300 hover:shadow-md">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">{label}</p>
            <Icon className="h-4 w-4 text-slate-400 group-hover:text-slate-600 transition-colors" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
            {error ? "—" : data ? data[key].toLocaleString() : <Skeleton className="h-8 w-20" />}
          </p>
        </div>
      ))}
    </div>
  );
}
