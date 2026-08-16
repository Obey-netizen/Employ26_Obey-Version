"use client";

import { useEffect, useState } from "react";
import type { DashboardCapabilityPayload } from "../../lib/api";
import { DataCenterShell } from "./data-center-shell";

export function DataCenterLoader() {
  const [catalog, setCatalog] = useState<DashboardCapabilityPayload[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/data-center/capabilities", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("capability catalog unavailable");
        return response.json() as Promise<DashboardCapabilityPayload[]>;
      })
      .then(setCatalog)
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setError(true);
      });
    return () => controller.abort();
  }, []);


  if (error) return <section aria-label="数据中心"><p role="alert">数据中心能力目录暂时无法读取，请稍后重试。</p></section>;
  if (catalog === null) return <section aria-label="数据中心"><p role="status">正在读取已核验的数据中心能力…</p></section>;
  return <DataCenterShell capabilities={catalog} />;
}
