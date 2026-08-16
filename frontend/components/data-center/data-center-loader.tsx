"use client";

import { useEffect, useState } from "react";
import type { DashboardCapabilityPayload } from "../../lib/api";
import type { AnalysisBlock } from "../../lib/analysis-block";
import type { Research } from "../../lib/research";
import { AnalysisBlockPicker } from "../analysis-block-picker";
import { DataCenterShell } from "./data-center-shell";

export function DataCenterLoader() {
  const [catalog, setCatalog] = useState<DashboardCapabilityPayload[] | null>(null);
  const [error, setError] = useState(false);
  const [research, setResearch] = useState<Research[]>([]);
  const [pendingBlock, setPendingBlock] = useState<AnalysisBlock | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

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

  useEffect(() => {
    void fetch("/research-api/research")
      .then(async (response) => response.ok ? response.json() as Promise<{ items: Research[] }> : { items: [] })
      .then((payload) => setResearch(payload.items));
  }, []);

  async function saveBlock(researchId: string, block: AnalysisBlock) {
    setSaveMessage(null);
    try {
      const response = await fetch(`/research-api/research/${researchId}/blocks`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(block),
      });
      if (!response.ok) throw new Error("save failed");
      setPendingBlock(null);
      setSaveMessage("分析块已保存到所选研究。");
    } catch {
      setSaveMessage("分析块未能保存，当前冻结结果仍保留在页面中。请重试。");
    }
  }

  if (error) return <section aria-label="数据中心"><p role="alert">数据中心能力目录暂时无法读取，请稍后重试。</p></section>;
  if (catalog === null) return <section aria-label="数据中心"><p role="status">正在读取已核验的数据中心能力…</p></section>;
  return <>
    <DataCenterShell capabilities={catalog} onCreateAnalysisBlock={(block) => { setPendingBlock(block); setSaveMessage(null); }} />
    {pendingBlock ? <AnalysisBlockPicker block={pendingBlock} research={research} onSubmit={(researchId, block) => void saveBlock(researchId, block)} /> : null}
    {saveMessage ? <p role="status">{saveMessage}</p> : null}
  </>;
}
