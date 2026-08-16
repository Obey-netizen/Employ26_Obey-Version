// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AnalysisBlockPicker } from "../components/analysis-block-picker";
import type { AnalysisBlock } from "../lib/analysis-block";

const block = { id: "block-1", kind: "query-result", title: "深圳市", userNote: "", createdAt: "2026-08-16T00:00:00Z", revision: 1, queryReference: { period: null, filters: [], dataUpdatedAt: null, correlationId: "cor" }, tableReference: { rows: [] }, chartReference: { rows: [] } } as AnalysisBlock;

describe("AnalysisBlockPicker", () => {
  it("submits a frozen block to the selected active research only", () => {
    const onSubmit = vi.fn();
    render(<AnalysisBlockPicker block={block} research={[{ id: "r1", name: "广东研究", status: "draft" }]} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole("button", { name: "保存到所选研究" }));
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("选择目标研究"), { target: { value: "r1" } });
    fireEvent.click(screen.getByRole("button", { name: "保存到所选研究" }));
    expect(onSubmit).toHaveBeenCalledWith("r1", block);
  });
});
