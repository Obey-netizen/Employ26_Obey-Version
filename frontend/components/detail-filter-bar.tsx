"use client";

import { useState, useRef, useEffect } from "react";
import { RotateCcw, X, SlidersHorizontal, Calendar, ChevronDown, Check } from "lucide-react";
import type { FilterOptionsResponse } from "@/lib/api";

export interface DetailFilters {
  platform: string; city: string; education: string; experience: string;
  industry: string; start: string; end: string;
}

export const EMPTY_DETAIL_FILTERS: DetailFilters = {
  platform: "", city: "", education: "", experience: "", industry: "", start: "", end: "",
};

const SELECT_FIELDS = [
  { key: "platform" as const, label: "平台" },
  { key: "city" as const, label: "城市" },
  { key: "education" as const, label: "学历" },
  { key: "experience" as const, label: "经验" },
  { key: "industry" as const, label: "行业" },
];

function toOptions(values?: string[]) {
  return (values ?? []).map((v) => ({ label: v, value: v }));
}

// Custom dropdown
function Dropdown({ label, value, options, onChange }: {
  label: string; value: string; options: { label: string; value: string }[]; onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const active = !!value;

  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-all
          ${active
            ? "border-sky-400 bg-sky-50/50 text-sky-700 shadow-sm"
            : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700"}`}
      >
        <span className={active ? "" : "text-slate-400"}>{active ? value : label}</span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform text-slate-400 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-1 w-52 rounded-xl border border-slate-200 bg-white py-1 shadow-xl animate-in fade-in zoom-in-95 origin-top">
          {!active && (
            <button
              type="button"
              onClick={() => { onChange(""); setOpen(false); }}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-slate-400 hover:bg-slate-50"
            >
              <span className="w-4" />
              {label}
            </button>
          )}
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => { onChange(o.value); setOpen(false); }}
              className={`flex w-full items-center gap-2 px-3 py-2 text-sm transition-colors hover:bg-sky-50
                ${o.value === value ? "text-sky-700 font-semibold bg-sky-50/50" : "text-slate-600"}`}
            >
              <span className="w-4 flex justify-center">
                {o.value === value && <Check className="h-3.5 w-3.5 text-sky-500" />}
              </span>
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function DetailFilterBar({ filters, options, onChange, onReset }: {
  filters: DetailFilters; options?: FilterOptionsResponse;
  onChange: (next: DetailFilters) => void; onReset: () => void;
}) {
  const set = (key: keyof DetailFilters, value: string) => onChange({ ...filters, [key]: value });
  const activeSelects = SELECT_FIELDS.filter((d) => filters[d.key]);
  const dateActive = filters.start || filters.end;
  const hasFilters = activeSelects.length > 0 || dateActive;

  const getOptions = (key: keyof DetailFilters) => {
    const map: Record<string, string[] | undefined> = {
      platform: options?.platforms, city: options?.cities, education: options?.educations,
      experience: options?.experiences, industry: options?.industries,
    };
    return toOptions(map[key]);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <SlidersHorizontal className="h-4 w-4 shrink-0 text-slate-400" />

        {SELECT_FIELDS.map(({ key, label }) => (
          <Dropdown
            key={key}
            label={label}
            value={filters[key]}
            options={getOptions(key)}
            onChange={(v) => set(key, v)}
          />
        ))}

        {/* Date from */}
        <div className={`flex items-center gap-2 rounded-lg border px-3 transition-all h-10
          ${filters.start ? "border-sky-400 bg-sky-50/50 shadow-sm" : "border-slate-200 bg-white"}`}>
          <Calendar className={`h-4 w-4 shrink-0 ${filters.start ? "text-sky-500" : "text-slate-400"}`} />
          <input type="date" value={filters.start}
            min={options?.date_min ?? undefined} max={options?.date_max ?? undefined}
            onChange={(e) => set("start", e.target.value)}
            className={`h-full border-0 bg-transparent text-sm outline-none [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 ${filters.start ? "text-sky-700" : "text-slate-400"}`}
            style={{ colorScheme: "light" }} />
        </div>

        {/* Date to */}
        <div className={`flex items-center gap-2 rounded-lg border px-3 transition-all h-10
          ${filters.end ? "border-sky-400 bg-sky-50/50 shadow-sm" : "border-slate-200 bg-white"}`}>
          <Calendar className={`h-4 w-4 shrink-0 ${filters.end ? "text-sky-500" : "text-slate-400"}`} />
          <input type="date" value={filters.end}
            min={options?.date_min ?? undefined} max={options?.date_max ?? undefined}
            onChange={(e) => set("end", e.target.value)}
            className={`h-full border-0 bg-transparent text-sm outline-none [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 ${filters.end ? "text-sky-700" : "text-slate-400"}`}
            style={{ colorScheme: "light" }} />
        </div>

        {hasFilters && (
          <button type="button" onClick={onReset}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-sm text-red-500 transition-all hover:bg-red-50">
            <RotateCcw className="h-3.5 w-3.5" />清除
          </button>
        )}
      </div>

      {hasFilters && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-400">当前筛选：</span>
          {activeSelects.map((d) => (
            <span key={d.key} className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-700">
              {d.label}: {filters[d.key]}
              <button type="button" onClick={() => set(d.key, "")} className="ml-0.5 rounded-full p-0.5 hover:bg-sky-200 transition-colors">
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
          {filters.start && (
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-700">
              从 {filters.start}
              <button type="button" onClick={() => set("start", "")} className="ml-0.5 rounded-full p-0.5 hover:bg-sky-200 transition-colors"><X className="h-2.5 w-2.5" /></button>
            </span>
          )}
          {filters.end && (
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-700">
              至 {filters.end}
              <button type="button" onClick={() => set("end", "")} className="ml-0.5 rounded-full p-0.5 hover:bg-sky-200 transition-colors"><X className="h-2.5 w-2.5" /></button>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
