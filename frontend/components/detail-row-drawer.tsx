"use client";

import useSWR from "swr";
import { X, Building2, MapPin, Calendar, Briefcase, GraduationCap, Clock, Hash, Code2 } from "lucide-react";
import { fetcher, type DetailRecord } from "@/lib/api";

function KV({ label, value, icon: Icon }: { label: string; value: string | number | null; icon?: React.ElementType }) {
  const text = value === null || value === undefined || value === "" ? "—" : String(value);
  return (
    <div className="flex items-start gap-3">
      {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />}
      <div className="min-w-0">
        <p className="text-xs text-slate-400">{label}</p>
        <p className="text-sm font-medium text-slate-700 break-words">{text}</p>
      </div>
    </div>
  );
}

function ChipList({ items, color }: { items: string[]; color: string }) {
  if (!items?.length) return <span className="text-sm text-slate-400">—</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((s, i) => (
        <span key={`${s}-${i}`} className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${color}`}>
          {s}
        </span>
      ))}
    </div>
  );
}

interface DetailRowDrawerProps { rid: string | null; onClose: () => void; }

export function DetailRowDrawer({ rid, onClose }: DetailRowDrawerProps) {
  const { data, error, isLoading } = useSWR<DetailRecord>(
    rid ? `/api/detail/record/${encodeURIComponent(rid)}` : null, fetcher,
  );

  if (!rid) return null;

  const occ = data?.occupation ?? null;
  const skills = data?.skills ?? null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
      {/* Panel */}
      <div className="relative z-10 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-800">记录详情</h2>
            <p className="text-xs text-slate-400 font-mono mt-0.5">{rid}</p>
          </div>
          <button type="button" onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {isLoading && <div className="space-y-4">{Array.from({ length: 8 }).map((_, i) => (<div key={i} className="h-8 animate-pulse rounded bg-slate-100" />))}</div>}
          {error && <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600">加载失败或记录不存在</div>}

          {data && (
            <div className="space-y-6">
              {/* Basic Info */}
              <section>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Briefcase className="h-4 w-4 text-sky-500" />基本信息
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <KV label="平台" value={data.source_platform} icon={Code2} />
                  <KV label="城市" value={data.work_city} icon={MapPin} />
                  <KV label="发布时间" value={data.publish_date} icon={Calendar} />
                  <KV label="公司名称" value={data.company_name} icon={Building2} />
                  <KV label="学历要求" value={data.education_requirement_raw} icon={GraduationCap} />
                  <KV label="经验要求" value={data.experience_requirement_raw} icon={Clock} />
                  <KV label="薪资" value={data.salary_raw} icon={Hash} />
                </div>
              </section>

              {/* Job Title */}
              <section>
                <h3 className="mb-2 text-sm font-semibold text-slate-800">岗位名称</h3>
                <p className="text-sm font-medium text-slate-700">{data.job_title || "—"}</p>
              </section>

              {/* Description */}
              {data.job_description_raw && (
                <section>
                  <h3 className="mb-2 text-sm font-semibold text-slate-800">岗位描述</h3>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <p className="whitespace-pre-wrap break-words text-sm text-slate-600 leading-relaxed max-h-48 overflow-y-auto">
                      {data.job_description_raw}
                    </p>
                  </div>
                </section>
              )}

              {/* Occupation */}
              <section>
                <h3 className="mb-3 text-sm font-semibold text-slate-800">职业匹配</h3>
                {occ?.is_matched ? (
                  <div className="grid grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <KV label="职业编码" value={occ.occupation_code} />
                    <KV label="职业名称" value={occ.occupation_title} />
                    <KV label="大类" value={occ.category_major} />
                    <KV label="中类" value={occ.category_medium} />
                    <KV label="小类" value={occ.category_minor} />
                    <KV label="细类" value={occ.category_detail} />
                    <KV label="匹配得分" value={occ.top1_score !== null ? Number(occ.top1_score).toFixed(4) : null} />
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">未匹配到职业分类</p>
                )}
              </section>

              {/* Skills */}
              <section>
                <h3 className="mb-3 text-sm font-semibold text-slate-800">
                  技能抽取
                  {skills && <span className="ml-2 text-xs font-normal text-slate-400">硬 {skills.hard_skill_count ?? 0} / 软 {skills.soft_skill_count ?? 0}</span>}
                </h3>
                <div className="space-y-3">
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-slate-500">硬技能</p>
                    <ChipList items={skills?.hard_skills ?? []} color="bg-blue-50 text-blue-700" />
                  </div>
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-slate-500">软技能</p>
                    <ChipList items={skills?.soft_skills ?? []} color="bg-emerald-50 text-emerald-700" />
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
