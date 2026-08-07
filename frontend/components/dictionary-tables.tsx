"use client";

import { useState } from "react";
import { ChevronRight, Database, Table2 } from "lucide-react";
import type { TableEntry } from "@/lib/api";

function formatRows(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(0)}k`;
  return `${n}`;
}

export function DictionaryTables({ tables }: { tables: TableEntry[] }) {
  const [expandedSchemas, setExpandedSchemas] = useState<Set<string>>(new Set());
  const [expandedTables, setExpandedTables] = useState<Set<string>>(new Set());

  // Group by schema
  const schemas = new Map<string, TableEntry[]>();
  for (const t of tables) {
    const list = schemas.get(t.schema) || [];
    list.push(t);
    schemas.set(t.schema, list);
  }

  const toggleSchema = (s: string) => {
    setExpandedSchemas((prev) => { const n = new Set(prev); if (n.has(s)) n.delete(s); else n.add(s); return n; });
  };
  const toggleTable = (key: string) => {
    setExpandedTables((prev) => { const n = new Set(prev); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  };

  if (!tables.length) {
    return <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-400"><Database className="h-4 w-4" />暂无表结构说明</div>;
  }

  return (
    <div className="space-y-3">
      {Array.from(schemas.entries()).map(([schemaName, schemaTables]) => {
        const isSchemaOpen = expandedSchemas.has(schemaName);
        const totalCols = schemaTables.reduce((s, t) => s + t.columns.length, 0);
        return (
          <div key={schemaName} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {/* Schema Header */}
            <button
              type="button"
              onClick={() => toggleSchema(schemaName)}
              className="flex w-full items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-slate-50"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50">
                <Database className="h-4 w-4 text-teal-600" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-teal-50 px-1.5 py-0.5 text-xs font-mono font-medium text-teal-700">{schemaName}</span>
                  <ChevronRight className={`h-3.5 w-3.5 text-slate-400 transition-transform ${isSchemaOpen ? "rotate-90" : ""}`} />
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  {schemaTables.length} 张表 · {totalCols} 个字段
                </p>
              </div>
            </button>

            {/* Schema Body */}
            {isSchemaOpen && (
              <div className="border-t border-slate-100 bg-slate-50/50 divide-y divide-slate-100">
                {schemaTables.map((t) => {
                  const tableKey = `${t.schema}.${t.table}`;
                  const isTableOpen = expandedTables.has(tableKey);
                  return (
                    <div key={tableKey}>
                      {/* Table Row */}
                      <button
                        type="button"
                        onClick={() => toggleTable(tableKey)}
                        className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-white"
                      >
                        <Table2 className="h-4 w-4 shrink-0 text-slate-400" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-slate-700">{t.table}</span>
                            <span className="text-xs text-slate-400">~{formatRows(t.approx_rows)} 行</span>
                          </div>
                          <p className="text-xs text-slate-400 truncate mt-0.5">{t.description}</p>
                        </div>
                        <ChevronRight className={`h-3.5 w-3.5 shrink-0 text-slate-300 transition-transform ${isTableOpen ? "rotate-90" : ""}`} />
                      </button>

                      {/* Columns */}
                      {isTableOpen && (
                        <div className="border-t border-slate-100 bg-white">
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead>
                                <tr className="border-b border-slate-100 bg-slate-50/80 text-left">
                                  <th className="w-1/4 px-5 py-2 text-xs font-medium text-slate-400 uppercase tracking-wider">字段名</th>
                                  <th className="w-1/5 px-5 py-2 text-xs font-medium text-slate-400 uppercase tracking-wider">类型</th>
                                  <th className="w-16 px-5 py-2 text-xs font-medium text-slate-400 uppercase tracking-wider">可空</th>
                                  <th className="px-5 py-2 text-xs font-medium text-slate-400 uppercase tracking-wider">说明</th>
                                </tr>
                              </thead>
                              <tbody>
                                {t.columns.map((c) => (
                                  <tr key={c.name} className="border-b border-slate-50 hover:bg-slate-50/30 transition-colors">
                                    <td className="px-5 py-2.5 font-mono text-xs font-medium text-slate-700">{c.name}</td>
                                    <td className="px-5 py-2.5 font-mono text-xs text-slate-500">{c.data_type}</td>
                                    <td className="px-5 py-2.5 text-xs">
                                      <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${c.is_nullable === "YES" ? "bg-amber-50 text-amber-600" : "bg-slate-100 text-slate-500"}`}>
                                        {c.is_nullable === "YES" ? "可空" : "NOT NULL"}
                                      </span>
                                    </td>
                                    <td className="px-5 py-2.5 text-xs text-slate-500">{c.description ?? "—"}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
