"use client";

import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import {
  BarChart3, BriefcaseBusiness, ShieldCheck, Sparkles, GraduationCap,
  Tags, TrendingUp, Search, BookOpen, FileText, ArrowLeft, ExternalLink,
} from "lucide-react";
import { DOCS, type DocSection } from "@/lib/docs";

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

function Section({ section }: { section: DocSection }) {
  return (
    <section className="mb-6">
      <h2 className="mb-3 text-lg font-semibold text-slate-800">{section.heading}</h2>
      {section.paragraphs?.map((p, i) => (
        <p key={i} className="mb-3 text-sm text-slate-600 leading-relaxed">{p}</p>
      ))}
      {section.bullets && (
        <ul className="mb-3 space-y-2">
          {section.bullets.map((b, i) => (
            <li key={i} className="flex items-start gap-2 text-sm text-slate-600">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
              <span className="leading-relaxed">{b}</span>
            </li>
          ))}
        </ul>
      )}
      {section.table && (
        <div className="my-3 overflow-hidden rounded-lg border border-slate-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                {section.table.headers.map((h) => (
                  <th key={h} className="px-4 py-2.5 text-left font-medium text-slate-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {section.table.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j} className="px-4 py-2.5 text-slate-600">{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {section.charts && (
        <div className="my-3 space-y-2">
          {section.charts.map((c) => (
            <div key={c.name} className="rounded-lg border border-slate-200 p-4">
              <p className="text-sm font-semibold text-slate-800">{c.name}</p>
              <dl className="mt-2 space-y-1.5 text-sm">
                <div className="flex gap-2">
                  <dt className="w-16 shrink-0 text-slate-400">展示内容</dt>
                  <dd className="text-slate-600">{c.shows}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-16 shrink-0 text-slate-400">数据来源</dt>
                  <dd className="font-mono text-xs text-slate-500 leading-relaxed">{c.source}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="w-16 shrink-0 text-slate-400">业务解读</dt>
                  <dd className="text-slate-600">{c.insight}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function DocDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const doc = DOCS.find((d) => d.slug === slug);
  if (!doc) notFound();

  const Icon = ICONS[doc.icon] ?? FileText;

  return (
    <div className="flex flex-1 flex-col">
      <div className="bg-gradient-to-br from-slate-50 via-white to-gray-100 px-4 py-6 lg:px-8 lg:py-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-slate-100 p-2">
              <Icon className="h-6 w-6 text-slate-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-800">
                {doc.title} — 设计文档
              </h1>
              <p className="mt-1 text-sm text-slate-500">{doc.summary}</p>
            </div>
          </div>
          <Link
            href={doc.pageHref}
            className="flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 shadow-sm transition-all hover:bg-slate-50 hover:text-slate-800"
          >
            <ExternalLink className="h-4 w-4" />前往页面
          </Link>
        </div>
      </div>

      <div className="bg-slate-50 p-4 lg:p-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:p-8">
          <Link
            href="/docs"
            className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 transition-colors hover:text-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />返回文档列表
          </Link>
          {doc.sections.map((s) => (
            <Section key={s.heading} section={s} />
          ))}
        </div>
      </div>
    </div>
  );
}
