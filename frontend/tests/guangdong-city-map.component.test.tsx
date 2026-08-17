// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { GuangdongCityMap, type GuangdongCityGeoJson } from "../components/data-center/guangdong-city-map";
import type { GuangdongCityMapRow } from "../lib/data-center/guangdong-city-map";

const rows: GuangdongCityMapRow[] = [
  { code: "440100", name: "广州", displayName: "广州市", availability: "unavailable", value: null },
  { code: "440300", name: "深圳", displayName: "深圳市", availability: "available", value: 12 },
];

const geojson: GuangdongCityGeoJson = {
  features: [
    { properties: { adcode: "440100" }, geometry: { type: "MultiPolygon", coordinates: [[[[113, 23], [113.4, 23], [113.4, 23.4], [113, 23.4], [113, 23]]]] } },
    { properties: { adcode: "440300" }, geometry: { type: "MultiPolygon", coordinates: [[[[114, 22.5], [114.4, 22.5], [114.4, 22.9], [114, 22.9], [114, 22.5]]]] } },
  ],
};

function SelectionHarness() {
  const [selectedCityCode, setSelectedCityCode] = useState<string | null>(null);
  return <GuangdongCityMap cities={rows} geojson={geojson} selectedCityCode={selectedCityCode} onCitySelect={setSelectedCityCode} />;
}

describe("GuangdongCityMap", () => {
  afterEach(cleanup);

  it("opens the boundary map at desktop widths so the SVG has a layout box", () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;

    render(<SelectionHarness />);

    expect(screen.getByText("展开广东 21 市行政边界图").closest("details")).toHaveAttribute("open");
    window.matchMedia = originalMatchMedia;
  });

  it("labels unavailable cities as not returned rather than zero and synchronizes city-list selection", () => {
    render(<SelectionHarness />);

    expect(screen.getByText("暂无数据（当前数据源未返回，不等于 0）")).toBeVisible();
    expect(screen.getByRole("table", { name: "广东城市数据表" })).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "广州市：暂无数据" }));

    expect(screen.getByText("当前选择：广州市（暂无数据）")).toBeVisible();
    expect(screen.getByRole("button", { name: "广州市：暂无数据" })).toHaveAttribute("aria-pressed", "true");
  });

  it("labels retained output as the previous successful result rather than the current query", () => {
    render(<GuangdongCityMap cities={rows} geojson={geojson} selectedCityCode={null} onCitySelect={() => undefined} isStale />);

    expect(screen.getByText("正在显示上一次成功的城市 Top N 查询结果")).toBeVisible();
    const staleControls = screen.getAllByRole("button", { name: "深圳市：上一次成功查询有数据：12" });
    expect(staleControls).toHaveLength(1);
    expect(staleControls[0]).toBeInTheDocument();
  });

  it("exposes SVG cities to keyboard navigation and selection", () => {
    render(<SelectionHarness />);

    const svgCity = screen
      .getAllByRole("button", { name: "深圳市：当前查询有数据：12" })
      .find((element) => element.namespaceURI === "http://www.w3.org/2000/svg");

    expect(svgCity).toHaveAttribute("tabindex", "0");
    fireEvent.keyDown(svgCity!, { key: "Enter" });
    expect(screen.getByRole("status")).toHaveTextContent("当前选择：深圳市（当前查询有数据：12）");

    const svgGuangzhou = screen
      .getAllByRole("button", { name: "广州市：暂无数据" })
      .find((element) => element.namespaceURI === "http://www.w3.org/2000/svg");
    fireEvent.keyDown(svgGuangzhou!, { key: " " });
    expect(screen.getByRole("status")).toHaveTextContent("当前选择：广州市（暂无数据）");
  });
});
