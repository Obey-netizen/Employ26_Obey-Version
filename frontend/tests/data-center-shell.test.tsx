// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DataCenterShell } from "../components/data-center/data-center-shell";
import type { DashboardCapabilityPayload, DashboardQueryResult, GuangdongCitySpec } from "../lib/api";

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
  frozen_source_id: "src-aaaaaaaaaaaaaaaa",
};

const cityCapabilities: DashboardCapabilityPayload[] = [
  {
    board_id: "jobs",
    title: "招聘数据",
    capabilities: [{
      metric_id: "jobs_records_by_standard_city_top", registry_query: "records-by-standard-city-top", title: "城市 Top N", description: "当前城市 Top N。",
      metric_label: "原始招聘信息记录数", metric_unit: "条", observation: "work_city", observation_id: "work_city",
      observation_label: "标准化工作城市", group_by: "work_city", group_by_id: "work_city", group_by_label: "标准化工作城市", filters: [],
      supported_sorts: ["-value"], supported_charts: ["table"], period_supported: false,
    }],
  },
  {
    board_id: "skills", title: "技能需求", capabilities: [{
      metric_id: "skills_records_by_hard_skill_top", registry_query: "skill-records-by-hard-skill-top", title: "硬技能 Top N", description: "当前硬技能 Top N。",
      metric_label: "关联条次", metric_unit: "条", observation: "hard_skill", observation_id: "hard_skill",
      observation_label: "硬技能", group_by: "hard_skill", group_by_id: "hard_skill", group_by_label: "硬技能", filters: [],
      supported_sorts: ["-value"], supported_charts: ["table"], period_supported: false,
    }],
  },
];

const selectableCityCapabilities: DashboardCapabilityPayload[] = [{
  board_id: "jobs",
  title: "招聘数据",
  capabilities: [
    {
      metric_id: "jobs_records_by_month", registry_query: "records-by-month", title: "月度招聘趋势", description: "当前月度趋势。",
      metric_label: "原始招聘信息记录数", metric_unit: "条", observation: "publish_month", observation_id: "publish_month",
      observation_label: "发布时间（月）", group_by: "publish_month", group_by_id: "publish_month", group_by_label: "发布时间（月）", filters: [],
      supported_sorts: ["period"], supported_charts: ["table"], period_supported: false,
    },
    cityCapabilities[0].capabilities[0],
  ],
}];

const cityResult: DashboardQueryResult = {
  ...priorResult,
  rows: [{ label: "深圳市", value: 12 }], chart_data: [{ label: "深圳市", value: 12 }], table_data: [{ label: "深圳市", value: 12 }],
};

const cities: GuangdongCitySpec[] = [
  { code: "440100", name: "广州", display_name: "广州市" },
  { code: "440300", name: "深圳", display_name: "深圳市" },
];

const cityGeojson = { features: [
  { properties: { adcode: "440100" }, geometry: { type: "MultiPolygon" as const, coordinates: [[[[113, 23], [113.4, 23], [113.4, 23.4], [113, 23.4], [113, 23]]]] } },
  { properties: { adcode: "440300" }, geometry: { type: "MultiPolygon" as const, coordinates: [[[[114, 22.5], [114.4, 22.5], [114.4, 22.9], [114, 22.9], [114, 22.5]]]] } },
] };

afterEach(() => cleanup());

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

  it("submits only the server-frozen source handle for a successful result", () => {
    const onSaveFrozenSource = vi.fn();
    render(<DataCenterShell capabilities={capabilities} initialResult={priorResult} onSaveFrozenSource={onSaveFrozenSource} />);

    fireEvent.click(screen.getByRole("button", { name: "加入研究分析块" }));

    expect(onSaveFrozenSource).toHaveBeenCalledWith("src-aaaaaaaaaaaaaaaa");
  });

  it("keeps the last successful city map visible while a replacement city query loads", () => {
    const fetchQuery = vi.fn(() => new Promise<DashboardQueryResult>(() => undefined));
    render(<DataCenterShell capabilities={cityCapabilities} cities={cities} geojson={cityGeojson} initialResult={cityResult} initialResultMetricId="jobs_records_by_standard_city_top" fetchQuery={fetchQuery} />);

    expect(screen.getByRole("region", { name: "广东城市数据地图" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "查询数据" }));
    expect(screen.getByRole("region", { name: "广东城市数据地图" })).toBeVisible();
    expect(screen.getByText("查询条件已修改，图表加载中")).toBeVisible();
  });

  it("continues to label a retained city result as previous output after an unchanged retry fails", async () => {
    const fetchQuery = vi.fn().mockRejectedValue(new Error("network unavailable"));
    render(<DataCenterShell capabilities={cityCapabilities} cities={cities} geojson={cityGeojson} initialResult={cityResult} initialResultMetricId="jobs_records_by_standard_city_top" fetchQuery={fetchQuery} />);

    fireEvent.click(screen.getByRole("button", { name: "查询数据" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("图表更新失败，当前仍显示上一次查询结果");
    expect(screen.getByRole("region", { name: "广东城市数据地图" })).toBeVisible();
    expect(screen.getByText("正在显示上一次成功的城市 Top N 查询结果")).toBeVisible();
    expect(screen.getByRole("columnheader", { name: "上一次成功查询数据" })).toBeVisible();
    expect(screen.getByRole("button", { name: "深圳市：上一次成功查询有数据：12" })).toBeInTheDocument();
  });

  it("does not relabel a previous city result as another board's current map", () => {
    render(<DataCenterShell capabilities={cityCapabilities} cities={cities} geojson={cityGeojson} initialResult={cityResult} initialResultMetricId="jobs_records_by_standard_city_top" />);

    fireEvent.click(screen.getByRole("button", { name: /技能需求/ }));

    expect(screen.queryByRole("region", { name: "广东城市数据地图" })).not.toBeInTheDocument();
    expect(screen.getByText("深圳市")).toBeVisible();
  });

  it("allows the user to select the registered city Top N capability before querying its map", async () => {
    const fetchQuery = vi.fn().mockResolvedValue(cityResult);
    render(<DataCenterShell capabilities={selectableCityCapabilities} cities={cities} geojson={cityGeojson} fetchQuery={fetchQuery} />);

    fireEvent.click(screen.getByRole("button", { name: "城市 Top N" }));
    fireEvent.click(screen.getByRole("button", { name: "查询数据" }));

    expect(await screen.findByRole("region", { name: "广东城市数据地图" })).toBeVisible();
    expect(fetchQuery).toHaveBeenCalledWith(expect.objectContaining({ metric_id: "jobs_records_by_standard_city_top" }));
  });

  it("hides the map and reports an integrity failure for an unregistered returned city label", () => {
    const invalidCityResult: DashboardQueryResult = { ...cityResult, table_data: [{ label: "未知城市", value: 12 }] };
    render(<DataCenterShell capabilities={cityCapabilities} cities={cities} geojson={cityGeojson} initialResult={invalidCityResult} initialResultMetricId="jobs_records_by_standard_city_top" />);

    expect(screen.queryByRole("region", { name: "广东城市数据地图" })).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("城市地图无法显示：当前结果包含未登记城市标签。");
  });
});
