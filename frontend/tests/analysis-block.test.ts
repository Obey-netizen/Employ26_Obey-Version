import { describe, expect, it } from "vitest";
import { createAnalysisBlock, removeAnalysisBlock, reviseAnalysisBlock } from "../lib/analysis-block";
import type { QueryState } from "../lib/data-center/query-state";

const successfulState: QueryState = {
  requestId: "request-1",
  status: "success",
  result: {
    rows: [{ label: "深圳市", value: 12 }],
    period: null,
    filters: [{ field: "platform", label: "来源平台", values: ["前程无忧"] }],
    page: 1,
    page_size: 20,
    total: 1,
    data_updated_at: "2026-08-16T08:00:00Z",
    chart_data: [{ label: "深圳市", value: 12 }],
    table_data: [{ label: "深圳市", value: 12 }],
    correlation_id: "cor-public",
    frozen_source_id: null,
  },
};

describe("createAnalysisBlock", () => {
  it("rejects a pending query because no result can be frozen", () => {
    expect(() => createAnalysisBlock({ ...successfulState, status: "loading" })).toThrow("successful query");
  });

  it("freezes a deep copy of a successful public result", () => {
    const block = createAnalysisBlock(successfulState, { title: "深圳市招聘记录" });
    if (!successfulState.result) throw new Error("test fixture must be successful");
    successfulState.result.table_data[0].value = 999;

    expect(block.title).toBe("深圳市招聘记录");
    expect(block.tableReference.rows[0].value).toBe(12);
    expect(block.queryReference.filters).toEqual([{ field: "platform", label: "来源平台", values: ["前程无忧"] }]);
  });

  it("returns the user's draft unchanged when a stale revision attempts an update", () => {
    const block = createAnalysisBlock(successfulState);
    const outcome = reviseAnalysisBlock(block, { userNote: "保留这段未保存说明" }, 0);

    expect(outcome).toEqual({
      code: "revision_conflict",
      recoverableInput: { userNote: "保留这段未保存说明" },
      current: block,
    });
  });

  it("removes only the selected frozen block", () => {
    const first = createAnalysisBlock(successfulState);
    const second = createAnalysisBlock(successfulState);
    expect(removeAnalysisBlock([first, second], first.id)).toEqual([second]);
  });
});
