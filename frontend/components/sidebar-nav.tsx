"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  BarChart3, BriefcaseBusiness, ShieldCheck, Sparkles,
  GraduationCap, Tags, Search, BookOpen, Menu, X, TrendingUp, FileText,
} from "lucide-react";

const NAV_ITEMS = [
  { label: "总览仪表盘", href: "/", icon: BarChart3, color: "text-blue-600 bg-blue-50" },
  { label: "招聘数据分析", href: "/jobs", icon: BriefcaseBusiness, color: "text-cyan-600 bg-cyan-50" },
  { label: "职业匹配分析", href: "/occupations", icon: ShieldCheck, color: "text-purple-600 bg-purple-50" },
  { label: "技能需求分析", href: "/skills", icon: Sparkles, color: "text-amber-600 bg-amber-50" },
  { label: "专业需求分析", href: "/major", icon: GraduationCap, color: "text-indigo-600 bg-indigo-50" },
  { label: "标注分析", href: "/annotations", icon: Tags, color: "text-emerald-600 bg-emerald-50" },
  { label: "趋势变化分析", href: "/trends", icon: TrendingUp, color: "text-rose-600 bg-rose-50" },
  { label: "数据明细查询", href: "/detail", icon: Search, color: "text-sky-600 bg-sky-50" },
  { label: "数据字典", href: "/dictionary", icon: BookOpen, color: "text-teal-600 bg-teal-50" },
  { label: "设计文档", href: "/docs", icon: FileText, color: "text-slate-600 bg-slate-100" },
];

const NAV_ITEMS_MAIN = NAV_ITEMS.slice(0, -1);

export function SidebarNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const close = () => {
    setClosing(true);
    setTimeout(() => { setOpen(false); setClosing(false); }, 200);
  };

  const content = (
    <>
      {/* Brand */}
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <Link href="/" onClick={close} className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100">
            <BarChart3 className="h-4 w-4 text-blue-600" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-slate-800">Employ26</p>
            <p className="text-[10px] text-slate-400">招聘数据可视化</p>
          </div>
        </Link>
        {/* Close btn - mobile only */}
        <button onClick={close} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden">
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-0.5 overflow-auto px-3 py-4">
        <p className="px-3 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">分析页面</p>
        {NAV_ITEMS_MAIN.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link key={item.label} href={item.href} onClick={close}
              className={cn(
                "group flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150",
                isActive
                  ? `${item.color} shadow-sm`
                  : "text-slate-600 hover:bg-slate-100",
              )}>
              <Icon className={cn("h-4 w-4 shrink-0", isActive ? "" : "text-slate-400 group-hover:text-slate-500")} />
              <span className="whitespace-nowrap">{item.label}</span>
            </Link>
          );
        })}
        <p className="px-3 pb-1.5 pt-4 text-[10px] font-semibold uppercase tracking-wider text-slate-400">资料</p>
        {NAV_ITEMS.slice(-1).map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || pathname.startsWith("/docs");
          return (
            <Link key={item.label} href={item.href} onClick={close}
              className={cn(
                "group flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150",
                isActive
                  ? `${item.color} shadow-sm`
                  : "text-slate-600 hover:bg-slate-100",
              )}>
              <Icon className={cn("h-4 w-4 shrink-0", isActive ? "" : "text-slate-400 group-hover:text-slate-500")} />
              <span className="whitespace-nowrap">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-100 px-5 py-3">
        <p className="text-[10px] text-slate-400">Employ26 Dashboard v0.1</p>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile hamburger */}
      <button
        onClick={() => setOpen(true)}
        className="fixed left-3 top-3 z-50 rounded-lg border border-slate-200 bg-white p-2 shadow-sm lg:hidden"
      >
        <Menu className="h-5 w-5 text-slate-600" />
      </button>

      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white">
        {content}
      </aside>

      {/* Mobile overlay sidebar */}
      {open && (
        <div className={`fixed inset-0 z-50 lg:hidden ${closing ? "animate-out fade-out duration-200" : "animate-in fade-in duration-200"}`}>
          <div className="absolute inset-0 bg-slate-900/40" onClick={close} />
          <aside className={`relative z-10 flex h-full w-60 flex-col border-r border-slate-200 bg-white shadow-2xl ${closing ? "animate-out slide-out-to-left duration-200" : "animate-in slide-in-from-left duration-200"}`}>
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
