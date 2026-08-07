"use client";

import { ArrowUpDown } from "lucide-react";
import type { DetailRow } from "@/lib/api";

const SORTABLE = new Set(["publish_date", "recruitment_record_id", "hard_skill_count", "soft_skill_count"]);
const dash = (v: string | number | null): string => v === null || v === undefined || v === "" ? "—" : String(v);

const COLUMNS = [
  { key: "recruitment_record_id", label: "记录ID", cls: "w-[130px]" },
  { key: "source_platform", label: "平台", cls: "w-[70px]" },
  { key: "work_city", label: "城市", cls: "w-[110px]" },
  { key: "job_title", label: "岗位名称", cls: "w-[160px]" },
  { key: "publish_date", label: "发布时间", cls: "w-[95px]" },
  { key: "education_requirement_raw", label: "学历", cls: "w-[72px]" },
  { key: "experience_requirement_raw", label: "经验", cls: "w-[72px]" },
  { key: "occupation_title", label: "职业识别", cls: "w-[140px]" },
  { key: "hard_skill_count", label: "硬技能", cls: "w-[60px]" },
  { key: "soft_skill_count", label: "软技能", cls: "w-[60px]" },
];

interface DetailTableProps {
  rows: DetailRow[]; sort: string; order: string;
  onSort: (key: string) => void; onRowClick: (rid: string) => void; loading?: boolean;
}

const thBase = "px-3 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider transition-colors truncate";
const tdBase = "px-3 py-3 text-slate-700 truncate";

export function DetailTable({ rows, sort, order, onSort, onRowClick, loading }: DetailTableProps) {
  if (loading) {
    return (
      <div className="overflow-x-auto">
        <table className="w-full table-fixed text-sm">
          <thead><tr className="border-b border-slate-200">{COLUMNS.map((c) => (<th key={c.key} className={`${thBase} ${c.cls}`}>{c.label}</th>))}</tr></thead>
        </table>
        <div className="space-y-1 p-2">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded bg-slate-100" />
          ))}
        </div>
      </div>
    );
  }

  if (rows.length === 0) {
    return <div className="flex h-64 items-center justify-center text-sm text-slate-400">暂无匹配数据，请调整筛选条件</div>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="border-b-2 border-slate-200 bg-slate-50/80">
            {COLUMNS.map((col) => {
              const sortable = SORTABLE.has(col.key);
              const active = sort === col.key;
              return (
                <th key={col.key}
                  onClick={sortable ? () => onSort(col.key) : undefined}
                  className={`${thBase} ${col.cls} ${sortable ? "cursor-pointer select-none hover:text-slate-700 hover:bg-slate-100" : ""}`}>
                  <span className="inline-flex items-center gap-1">
                    {col.label}
                    {active && <ArrowUpDown className={`h-3 w-3 shrink-0 ${order === "asc" ? "text-sky-500" : "text-sky-500 rotate-180"}`} />}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row, i) => {
            const text = String(row.recruitment_record_id);
            const occ = row.is_matched && row.occupation_title ? row.occupation_title : "未匹配";
            return (
              <tr key={text}
                onClick={() => onRowClick(text)}
                className={`cursor-pointer transition-colors hover:bg-sky-50/70 ${i % 2 === 0 ? "bg-white" : "bg-slate-50/30"}`}>
                <td className={`${tdBase} ${COLUMNS[0].cls} font-mono text-xs`} title={text}>{text}</td>
                <td className={`${tdBase} ${COLUMNS[1].cls}`} title={dash(row.source_platform)}>{dash(row.source_platform)}</td>
                <td className={`${tdBase} ${COLUMNS[2].cls}`} title={dash(row.work_city)}>{dash(row.work_city)}</td>
                <td className={`${tdBase} ${COLUMNS[3].cls} font-medium`} title={dash(row.job_title)}>{dash(row.job_title)}</td>
                <td className={`${tdBase} ${COLUMNS[4].cls}`} title={dash(row.publish_date)}>{dash(row.publish_date)}</td>
                <td className={`${tdBase} ${COLUMNS[5].cls}`} title={dash(row.education_requirement_raw)}>{dash(row.education_requirement_raw)}</td>
                <td className={`${tdBase} ${COLUMNS[6].cls}`} title={dash(row.experience_requirement_raw)}>{dash(row.experience_requirement_raw)}</td>
                <td className={`${tdBase} ${COLUMNS[7].cls}`} title={occ}>{occ}</td>
                <td className={`${tdBase} ${COLUMNS[8].cls} text-center`} title={dash(row.hard_skill_count)}>{dash(row.hard_skill_count)}</td>
                <td className={`${tdBase} ${COLUMNS[9].cls} text-center`} title={dash(row.soft_skill_count)}>{dash(row.soft_skill_count)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
