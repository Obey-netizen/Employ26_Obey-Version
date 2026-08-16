// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DataCenterShell } from "../components/data-center/data-center-shell";
import type { AnalysisBlock } from "../lib/analysis-block";
import type { DashboardCapabilityPayload, DashboardQueryResult } from "../lib/api";

const capabilities: DashboardCapabilityPayload[] = [{
  board_id: "jobs",
  title: "招聘数据",
  capabilities: [{
    metric_id: "record_count",
    registry_query: "records-by-month",
    title: "招聘信息记录时间变化",
    description: "按月查看招聘信息记录变化。",
    metric_label: "原始招聘信息记录数",
    metric_unit: "条",
    observation: "publish_month",
    observation_id: "publish_month",
    observation_label: "发布时间（月）",
    group_by: null,
    group_by_id: null,
    group_by_label: null,
    filters: [{ field: "platform", label: "来源平台" }],
    supported_sorts: ["-value"],
    supported_charts: ["line"],
    period_supported: true,
  }],
}];

const priorResult: DashboardQueryResult = {
  rows: [{ label: "深圳市", value: 1 }],
  period: null,
  filters: [],
  page: 1,
  page_size: 20,
  total: 1,
  data_updated_at: "2026-08-15T09:00:00Z",
  chart_data: [{ label: "深圳市", value: 1 }],
  table_data: [{ label: "深圳市", value: 1 }],
  correlation_id: "cor-prior",
};

describe("DataCenterShell", () => {
  it("retains the prior public table while a registered filter query is loading", async () => {
    const fetchQuery = vi.fn(() => new Promise<DashboardQueryResult>(() => undefined));

    render(
      <DataCenterShell
        capabilities={capabilities}
        initialResult={priorResult}
        fetchQuery={fetchQuery}
      />,
    );

    fireEvent.change(screen.getByLabelText("来源平台"), { target: { value: "前程无忧" } });
    fireEvent.click(screen.getByRole("button", { name: "查询数据" }));

    expect(screen.getByText("深圳市")).toBeVisible();
    expect(screen.getByText("查询条件已修改，图表加载中")).toBeVisible();
    await waitFor(() => expect(fetchQuery).toHaveBeenCalledWith(expect.objectContaining({
      board_id: "jobs",
      metric_id: "record_count",
      filters: [{ field: "platform", label: "来源平台", values: ["前程无忧"] }],
    })));
  });

  it("offers a frozen analysis block only for a successful result", () => {
    const onCreateAnalysisBlock = vi.fn();
    render(<DataCenterShell capabilities={capabilities} initialResult={priorResult} onCreateAnalysisBlock={onCreateAnalysisBlock} />);

    fireEvent.click(screen.getByRole("button", { name: "加入研究分析块" }));

    expect(onCreateAnalysisBlock).toHaveBeenCalledWith(expect.objectContaining({
      kind: "query-result",
      tableReference: { rows: [{ label: "深圳市", value: 1 }] },
    }) satisfies Partial<AnalysisBlock>);
  });
});
