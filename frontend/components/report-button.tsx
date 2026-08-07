"use client";

import { useState, useRef, useEffect } from "react";
import { Download, FileText, FileType, ChevronDown } from "lucide-react";

export function ReportButton({ page, label = "导出报告", extra = "" }: {
  page: string; label?: string; extra?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const suffix = extra ? `&${extra}` : "";

  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className="relative shrink-0">
      <div className="flex rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden">
        <a
          href={`/api/report/${page}?fmt=pdf${suffix}`}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-600 transition-all hover:bg-slate-50 hover:text-slate-800"
        >
          <Download className="h-4 w-4" />
          {label}
        </a>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="border-l border-slate-200 px-2 text-slate-400 transition-colors hover:bg-slate-50 hover:text-slate-600"
        >
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-1 w-40 rounded-xl border border-slate-200 bg-white py-1 shadow-xl animate-in fade-in zoom-in-95 origin-top">
          <a
            href={`/api/report/${page}?fmt=pdf${suffix}`}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 font-medium"
          >
            <FileType className="h-4 w-4 text-red-500" /> PDF 格式
          </a>
          <a
            href={`/api/report/${page}?fmt=md${suffix}`}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
          >
            <FileText className="h-4 w-4 text-slate-400" /> Markdown 格式
          </a>
        </div>
      )}
    </div>
  );
}
