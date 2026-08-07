"use client";

import { useState } from "react";
import useSWR from "swr";
import { Search, Download, ChevronLeft, ChevronRight } from "lucide-react";
import { DocLink } from "@/components/doc-link";
import { DetailFilterBar, EMPTY_DETAIL_FILTERS, type DetailFilters } from "@/components/detail-filter-bar";
import { DetailTable } from "@/components/detail-table";
import { DetailRowDrawer } from "@/components/detail-row-drawer";
import { fetcher, type DetailRecordsResponse, type FilterOptionsResponse } from "@/lib/api";

const PAGE_SIZES = [20, 50, 100];
const EXPORT_CAP = 50000;

function toQuery(filters: DetailFilters, keyword: string, sort: string, order: string, page: number, pageSize: number): string {
  const params = new URLSearchParams();
  (Object.keys(filters) as (keyof DetailFilters)[]).forEach((k) => { if (filters[k]) params.set(k, filters[k]); });
  if (keyword) params.set("keyword", keyword);
  params.set("sort", sort); params.set("order", order);
  params.set("page", String(page)); params.set("page_size", String(pageSize));
  return params.toString();
}

export default function DetailPage() {
  const [filters, setFilters] = useState<DetailFilters>(EMPTY_DETAIL_FILTERS);
  const [keyword, setKeyword] = useState("");
  const [keywordInput, setKeywordInput] = useState("");
  const [sort, setSort] = useState("publish_date");
  const [order, setOrder] = useState("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [activeRid, setActiveRid] = useState<string | null>(null);

  const { data: options } = useSWR<FilterOptionsResponse>("/api/detail/filter-options", fetcher);
  const q = toQuery(filters, keyword, sort, order, page, pageSize);
  const { data, isLoading } = useSWR<DetailRecordsResponse>(`/api/detail/records?${q}`, fetcher);

  const total = data?.total ?? 0;
  const isEstimate = data?.total_is_estimate ?? false;
  const totalPages = isEstimate ? null : Math.max(1, Math.ceil(total / pageSize));
  const resetToFirst = () => setPage(1);

  const handleSort = (key: string) => { if (key === sort) setOrder((o) => (o === "asc" ? "desc" : "asc")); else { setSort(key); setOrder("desc"); } resetToFirst(); };
  const exportQ = toQuery(filters, keyword, sort, order, 1, pageSize);
  const overCap = total > EXPORT_CAP;

  return (
    <div className="flex flex-1 flex-col">
      {/* Hero */}
      <div className="bg-gradient-to-br from-sky-50 via-white to-blue-50 px-4 py-5 lg:px-8 lg:py-7">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-sky-100 p-2"><Search className="h-6 w-6 text-sky-600" /></div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-800">数据明细查询</h1>
              <p className="mt-1 text-sm text-slate-500">
                {isEstimate ? "约 " : "共 "}{total.toLocaleString()} 条记录
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <DocLink slug="detail" />
            {/* Search */}
            <div className="hidden sm:flex items-center rounded-lg border border-slate-200 bg-white shadow-sm">
              <input type="text" value={keywordInput} placeholder="搜索岗位名称…"
                onChange={(e) => setKeywordInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { setKeyword(keywordInput.trim()); resetToFirst(); } }}
                className="h-9 w-48 bg-transparent px-3 text-sm outline-none" />
              <button type="button" onClick={() => { setKeyword(keywordInput.trim()); resetToFirst(); }}
                className="h-9 rounded-r-lg bg-slate-800 px-4 text-sm text-white transition-colors hover:bg-slate-700">
                搜索
              </button>
            </div>
            {/* Export */}
            <a href={`/api/detail/export?${exportQ}`}
              className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm transition-colors ${overCap ? "border-amber-200 bg-amber-50 text-amber-600" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
              <Download className="h-4 w-4" />导出 CSV
            </a>
          </div>
        </div>
        {overCap && <p className="mt-2 text-xs text-amber-600">结果超过 5 万行，仅导出前 5 万行，请加筛选缩小范围</p>}
      </div>

      {/* Content */}
      <div className="bg-slate-50 p-4 lg:p-6">
        {/* Filter Bar */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <DetailFilterBar filters={filters} options={options} onChange={(next) => { setFilters(next); resetToFirst(); }}
            onReset={() => { setFilters(EMPTY_DETAIL_FILTERS); setKeyword(""); setKeywordInput(""); resetToFirst(); }} />
        </div>

        {/* Table */}
        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <DetailTable rows={data?.rows ?? []} sort={sort} order={order} onSort={handleSort} onRowClick={setActiveRid} loading={isLoading} />
        </div>

        {/* Pagination */}
        <div className="mt-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-400">每页</span>
            <div className="flex rounded-lg border border-slate-200 bg-white">
              {PAGE_SIZES.map((s) => (
                <button key={s} type="button" onClick={() => { setPageSize(s); resetToFirst(); }}
                  className={`px-3 py-1.5 text-sm transition-colors ${pageSize === s ? "bg-slate-800 text-white" : "text-slate-600 hover:bg-slate-50"} ${s !== PAGE_SIZES[0] ? "border-l border-slate-200" : ""}`}>
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40">
              <ChevronLeft className="h-4 w-4" />上一页
            </button>
            <span className="flex items-center gap-1 px-2 text-slate-500">
              第 <input type="number" min={1} max={totalPages ?? undefined} value={page}
                onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n) && n >= 1) setPage(totalPages ? Math.min(n, totalPages) : n); }}
                className="h-8 w-14 rounded border border-slate-200 bg-white text-center text-sm" /> 页
              {totalPages ? ` / ${totalPages}` : ""}
            </span>
            <button type="button"
              disabled={(totalPages !== null && page >= totalPages) || (data?.rows?.length ?? 0) < pageSize}
              onClick={() => setPage((p) => p + 1)}
              className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40">
              下一页<ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <DetailRowDrawer rid={activeRid} onClose={() => setActiveRid(null)} />
    </div>
  );
}
