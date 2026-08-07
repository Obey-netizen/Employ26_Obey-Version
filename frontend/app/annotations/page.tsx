"use client";

import useSWR from "swr";
import { Tags } from "lucide-react";
import { ReportButton } from "@/components/report-button";
import { DocLink } from "@/components/doc-link";
import { AnnotationChoiceChart, AnnotationAnnotatorChart, AnnotationLeadTimeChart, AnnotationSourceChart, AnnotationValidationChart, AnnotationCoverageChart } from "@/components/annotations-charts";
import { AnnotationsDistributionsResponse, fetcher } from "@/lib/api";

export default function AnnotationsPage() {
  const { data, error } = useSWR<AnnotationsDistributionsResponse>("/api/annotations/distributions", fetcher);
  return (
    <div className="flex flex-1 flex-col">
      <div className="bg-gradient-to-br from-emerald-50 via-white to-green-50 px-4 py-6 lg:px-8 lg:py-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-emerald-100 p-2">
              <Tags className="h-6 w-6 text-emerald-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-800">标注分析</h1>
              <p className="mt-1 text-sm text-slate-500">
                {data ? `基于 Label Studio 第二轮标注：任务 ${data.total_tasks.toLocaleString()} / 标注明细 ${data.total_annotations.toLocaleString()}` : "加载中…"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <DocLink slug="annotations" />
            <ReportButton page="annotations" />
          </div>
        </div>
      </div>
      <div className="bg-slate-50 p-4 lg:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <AnnotationChoiceChart data={data?.choice_dist} error={error} />
          <AnnotationAnnotatorChart data={data?.annotator_dist} error={error} />
          <AnnotationLeadTimeChart data={data?.lead_time_hist} error={error} />
          <AnnotationSourceChart data={data?.sample_source_dist} error={error} />
          <AnnotationValidationChart data={data?.validation_choice} error={error} />
          <AnnotationCoverageChart data={data?.task_coverage} error={error} />
        </div>
      </div>
    </div>
  );
}
