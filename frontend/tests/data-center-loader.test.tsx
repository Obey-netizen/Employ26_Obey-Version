// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DataCenterLoader } from "../components/data-center/data-center-loader";
import type { DashboardCapabilityPayload } from "../lib/api";

const catalog: DashboardCapabilityPayload[] = [
  {
    board_id: "jobs",
    title: "招聘数据",
    capabilities: [{
      metric_id: "record_count", registry_query: "records-by-month", title: "招聘趋势", description: "已核验固定趋势。",
      metric_label: "原始招聘信息记录数", metric_unit: "条", observation: "publish_month", observation_id: "publish_month",
      observation_label: "发布时间（月）", group_by: null, group_by_id: null, group_by_label: null, filters: [],
      supported_sorts: ["period"], supported_charts: ["table"], period_supported: false,
    }],
  },
  { board_id: "annotations", title: "标注分析", capabilities: [] },
];

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("DataCenterLoader", () => {
  it("loads the audited catalog and disables a board without a verified capability", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => catalog });
    vi.stubGlobal("fetch", fetchMock);

    render(<DataCenterLoader />);

    expect(await screen.findByRole("button", { name: /招聘数据/ })).toBeEnabled();
    expect(screen.getByRole("button", { name: /标注分析/ })).toBeDisabled();
    expect(fetchMock).toHaveBeenCalledWith("/api/data-center/capabilities", expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  it("loads the existing public city registry and static boundary asset without adding a map API", async () => {
    const fetchMock = vi.fn((url: string) => {
      if (url === "/api/data-center/capabilities") return Promise.resolve({ ok: true, json: async () => catalog });
      if (url === "/research-api/research") return Promise.resolve({ ok: true, json: async () => ({ items: [] }) });
      if (url === "/api/research/registry") return Promise.resolve({ ok: true, json: async () => ({ cities: [] }) });
      if (url === "/geo/guangdong-prefecture-cities.geojson") return Promise.resolve({ ok: true, json: async () => ({ features: [] }) });
      throw new Error(`unexpected URL: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<DataCenterLoader />);

    expect(await screen.findByRole("button", { name: /招聘数据/ })).toBeEnabled();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/research/registry", expect.objectContaining({ signal: expect.any(AbortSignal) })));
    expect(fetchMock).toHaveBeenCalledWith("/geo/guangdong-prefecture-cities.geojson", expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });
});
