"use client";

import useSWR from "swr";
import { BookOpen, BarChart3, Database } from "lucide-react";
import { DocLink } from "@/components/doc-link";
import { DictionaryMetrics } from "@/components/dictionary-metrics";
import { DictionaryTables } from "@/components/dictionary-tables";
import { fetcher, type DictionaryResponse } from "@/lib/api";

export default function DictionaryPage() {
  const { data, error, isLoading } = useSWR<DictionaryResponse>("/api/dictionary", fetcher);

  const metricCount = data?.metric_groups?.reduce((s, g) => s + g.metrics.length, 0) ?? 0;
  const tableCount = data?.tables?.length ?? 0;

  return (
    <div className="flex flex-1 flex-col">
      {/* Hero */}
      <div className="bg-gradient-to-br from-teal-50 via-white to-emerald-50 px-4 py-6 lg:px-8 lg:py-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-teal-100 p-2">
              <BookOpen className="h-6 w-6 text-teal-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-800">数据字典</h1>
              <p className="mt-1 text-sm text-slate-500">
                项目数据资产说明：指标口径定义与数据库结构文档
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden text-center sm:block">
              <p className="text-2xl font-bold text-slate-800">{metricCount || "—"}</p>
              <p className="text-xs text-slate-400">指标定义</p>
            </div>
            <div className="hidden h-8 w-px bg-slate-200 sm:block" />
            <div className="hidden text-center sm:block">
              <p className="text-2xl font-bold text-slate-800">{tableCount || "—"}</p>
              <p className="text-xs text-slate-400">数据表</p>
            </div>
            <DocLink slug="dictionary" />
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="bg-slate-50 p-4 lg:p-6">
        {isLoading && (
          <div className="space-y-4">
            <div className="h-40 animate-pulse rounded-xl bg-white" />
            <div className="h-60 animate-pulse rounded-xl bg-white" />
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
            加载失败: {error.message}
          </div>
        )}
        {data && (
          <div className="space-y-8">
            {/* 指标口径 */}
            <section>
              <div className="mb-4 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-teal-600" />
                <h2 className="text-lg font-semibold text-slate-800">指标口径说明</h2>
                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs text-slate-500">
                  {metricCount} 项
                </span>
              </div>
              <DictionaryMetrics groups={data.metric_groups} />
            </section>

            {/* 数据库对象 */}
            <section>
              <div className="mb-4 flex items-center gap-2">
                <Database className="h-5 w-5 text-teal-600" />
                <h2 className="text-lg font-semibold text-slate-800">数据库对象字典</h2>
                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs text-slate-500">
                  {tableCount} 张表
                </span>
              </div>
              <DictionaryTables tables={data.tables} />
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
