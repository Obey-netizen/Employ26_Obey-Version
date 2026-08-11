import type { Metadata } from "next";
import "./globals.css";
import { RouteChrome } from "@/components/route-chrome";
import { SWRProvider } from "@/components/swr-provider";

export const metadata: Metadata = {
  title: {
    default: "Employ26 · 广东招聘数据科研工作台",
    template: "%s · Employ26",
  },
  description: "面向项目核心负责人的广东招聘数据科研工作台。",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#main-content">
          跳到主要内容
        </a>
        <SWRProvider>
          <RouteChrome>{children}</RouteChrome>
        </SWRProvider>
      </body>
    </html>
  );
}
