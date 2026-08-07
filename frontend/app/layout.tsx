import type { Metadata } from "next";
import "./globals.css";
import { SidebarNav } from "@/components/sidebar-nav";
import { SWRProvider } from "@/components/swr-provider";

export const metadata: Metadata = {
  title: "Employ26 招聘数据可视化",
  description: "广东省招聘数据 NLP 分析仪表盘",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="bg-slate-50">
        <SWRProvider>
          <div className="flex min-h-screen">
            <SidebarNav />
            <div className="flex flex-1 flex-col">
              <main className="flex-1 overflow-auto">{children}</main>
            </div>
          </div>
        </SWRProvider>
      </body>
    </html>
  );
}
