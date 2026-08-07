"use client";

import Link from "next/link";
import { FileText } from "lucide-react";

export function DocLink({ slug }: { slug: string }) {
  return (
    <Link
      href={`/docs/${slug}`}
      title="查看设计文档"
      className="flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-500 shadow-sm transition-all hover:bg-slate-50 hover:text-slate-800 hover:shadow"
    >
      <FileText className="h-4 w-4" />
      <span className="hidden sm:inline">文档</span>
    </Link>
  );
}
