"use client";

import { useState } from "react";
import { ChevronDown, Info } from "lucide-react";
import type { MetricGroup } from "@/lib/api";

export function DictionaryMetrics({ groups }: { groups: MetricGroup[] }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set(groups.slice(0, 2).map((g) => g.page)));

  const toggle = (page: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(page)) next.delete(page); else next.add(page);
      return next;
    });
  };

  if (!groups.length) {
    return <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-400"><Info className="h-4 w-4" />暂无指标说明</div>;
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {groups.map((group) => {
        const isOpen = expanded.has(group.page);
        return (
          <div key={group.page} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md">
            {/* Card Header */}
            <button
              type="button"
              onClick={() => toggle(group.page)}
              className="flex w-full items-center justify-between px-5 py-4 text-left transition-colors hover:bg-slate-50"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="shrink-0 rounded-md bg-slate-100 px-2 py-1 text-xs font-mono font-medium text-slate-500">
                  {group.metrics.length}
                </span>
                <h3 className="font-semibold text-slate-800 truncate">{group.page}</h3>
              </div>
              <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
            </button>

            {/* Card Body */}
            {isOpen && (
              <div className="border-t border-slate-100">
                <div className="divide-y divide-slate-50">
                  {group.metrics.map((m) => (
                    <div key={m.key} className="px-5 py-4 transition-colors hover:bg-slate-50/50">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-800">{m.name}</p>
                        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 max-w-32 truncate" title={m.source}>
                          {m.source}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{m.definition}</p>
                      {m.notes && (
                        <p className="mt-1 text-xs text-amber-600 flex items-center gap-1">
                          <Info className="h-3 w-3" /> {m.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
