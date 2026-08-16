"use client";

import { useState } from "react";
import type { AnalysisBlock } from "../lib/analysis-block";

type ResearchChoice = { id: string; name: string; status: "draft" | "archived" };

export function AnalysisBlockPicker({ block, research, onSubmit }: {
  block: AnalysisBlock;
  research: ResearchChoice[];
  onSubmit: (researchId: string, block: AnalysisBlock) => void;
}) {
  const [researchId, setResearchId] = useState("");
  const activeResearch = research.filter((item) => item.status === "draft");
  return (
    <section aria-label="加入研究分析块">
      <label>选择目标研究
        <select aria-label="选择目标研究" value={researchId} onChange={(event) => setResearchId(event.target.value)}>
          <option value="">请选择研究</option>
          {activeResearch.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <button type="button" onClick={() => { if (researchId) onSubmit(researchId, block); }}>保存到所选研究</button>
    </section>
  );
}
