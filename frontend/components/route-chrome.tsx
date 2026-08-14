"use client";

import { usePathname } from "next/navigation";
import { EnvironmentBanner } from "@/components/environment-banner";
import { ProductNav } from "@/components/product-nav";
import { SidebarNav } from "@/components/sidebar-nav";

const PRODUCT_ROUTES = ["/workbench", "/research", "/data", "/catalog", "/exports", "/methodology", "/maintenance", "/occupations"];

export function RouteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (pathname === "/") return children;

  if (PRODUCT_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`))) {
    return (
      <div className="product-app">
        <EnvironmentBanner />
        <ProductNav />
        <main id="main-content" className="product-main">{children}</main>
      </div>
    );
  }

  return (
    <div className="legacy-app">
      <SidebarNav />
      <main id="main-content" className="legacy-main">{children}</main>
    </div>
  );
}
