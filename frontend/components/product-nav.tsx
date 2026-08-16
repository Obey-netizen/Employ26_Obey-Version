"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Database, Download, FlaskConical, Library, Wrench } from "lucide-react";
import { cn } from "../lib/utils";

const links = [
  { href: "/workbench", label: "研究首页", icon: FlaskConical },
  { href: "/research", label: "研究库", icon: Library },
  { href: "/data", label: "数据中心", icon: Database },
  { href: "/exports", label: "导出中心", icon: Download },
  { href: "/methodology", label: "方法与质量", icon: BookOpen },
];

export function ProductNav() {
  const pathname = usePathname();

  return (
    <header className="product-header">
      <div className="product-header-inner">
        <Link href="/" className="product-brand" aria-label="返回 Employ26 首页">
          <span aria-hidden="true">E26</span>
          <strong>Employ26</strong>
        </Link>
        <nav aria-label="全局科研导航">
          {links.map(({ href, label, icon: Icon }) => {
            const active = pathname === href
              || (href !== "/workbench" && pathname.startsWith(`${href}/`))
              || (href === "/data" && (pathname === "/catalog" || pathname === "/obey-demo"));
            return (
              <Link aria-label={`打开${label}`} className={cn("product-nav-link", active && "is-active")} href={href} key={href}>
                <Icon aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
        <Link aria-label="打开维护中心" className="maintenance-link" href="/maintenance">
          <Wrench aria-hidden="true" />
          <span>维护中心</span>
        </Link>
      </div>
    </header>
  );
}
