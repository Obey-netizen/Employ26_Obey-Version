"use client";

import Link from "next/link";
import {
  BarChart3, BriefcaseBusiness, ShieldCheck, Sparkles, GraduationCap,
  Tags, TrendingUp, Search, BookOpen, FileText, ArrowRight,
} from "lucide-react";
import { DOCS } from "@/lib/docs";

const ICONS: Record<string, React.ElementType> = {
  overview: BarChart3,
  jobs: BriefcaseBusiness,
  occupations: ShieldCheck,
  skills: Sparkles,
  major: GraduationCap,
  annotations: Tags,
  trends: TrendingUp,
  detail: Search,
  dictionary: BookOpen,
};

export default function DocsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="bg-gradient-to-br from-slate-50 via-white to-gray-100 px-4 py-6 lg:px-8 lg:py-8">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-slate-100 p-2">
            <FileText className="h-6 w-6 text-slate-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-800">设计实现文档</h1>
            <p className="mt-1 text-sm text-slate-500">
              各页面设计思路、数据源、技术实现与性能考量
            </p>
          </div>
        </div>
      </div>

      <div className="bg-slate-50 p-4 lg:p-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {DOCS.map((doc) => {
            const Icon = ICONS[doc.icon] ?? FileText;
            return (
              <Link
                key={doc.slug}
                href={`/docs/${doc.slug}`}
                className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-200 hover:border-slate-300 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <div className="rounded-lg bg-slate-100 p-2">
                    <Icon className="h-5 w-5 text-slate-600" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-slate-800">{doc.title}</h2>
                <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{doc.summary}</p>
                <p className="mt-3 text-xs text-slate-400">
                  {doc.sections.length} 个章节 · 查看设计文档
                </p>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
