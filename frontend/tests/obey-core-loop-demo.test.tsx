import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ObeyCoreLoopDemo } from "../components/obey-core-loop-demo";

afterEach(cleanup);

describe("ObeyCoreLoopDemo", () => {
  it("does not render a second top-level demo navigation", () => {
    render(<ObeyCoreLoopDemo />);

    expect(screen.queryByRole("navigation", { name: "演示路径" })).toBeNull();
  });

  it("opens on the two-entry research home", () => {
    render(<ObeyCoreLoopDemo />);

    expect(screen.getByRole("heading", { name: "选择数据中心或研究库，开始组织研究" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "进入数据中心" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "查看研究库 Demo" })).toBeTruthy();
  });

  it("shows eight data-view actions and the hiring chart by default", () => {
    render(<ObeyCoreLoopDemo />);

    fireEvent.click(screen.getByRole("button", { name: "进入数据中心" }));

    expect(screen.getByRole("navigation", { name: "数据中心分析板块" }).querySelectorAll("button")).toHaveLength(8);

    expect(screen.getByRole("button", { name: "查看招聘数据" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "招聘数据趋势图" })).toBeTruthy();
  });

  it("updates the data-center preview when a vertical board navigation item is selected", () => {
    render(<ObeyCoreLoopDemo />);

    fireEvent.click(screen.getByRole("button", { name: "进入数据中心" }));

    expect(screen.getByRole("navigation", { name: "数据中心分析板块" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "招聘数据" })).toBeTruthy();
    expect(screen.getByText("2026 年上半年 · 广州、深圳、佛山 · 制造业")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "查看技能需求" }));

    expect(screen.getByRole("heading", { name: "技能需求" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "技能需求演示图表" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "查看招聘数据 Demo" })).toBeNull();
  });

  it("places each data-view action in the left navigation and renders its chart on the right", () => {
    render(<ObeyCoreLoopDemo />);

    fireEvent.click(screen.getByRole("button", { name: "进入数据中心" }));
    fireEvent.click(screen.getByRole("button", { name: "查看技能需求" }));

    expect(screen.getByRole("button", { name: "查看招聘数据" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "查看技能需求" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "技能需求演示图表" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "查看招聘数据 Demo" })).toBeNull();
  });

  it("chooses different visual forms for trend, composition, status, detail, and dictionary data", () => {
    render(<ObeyCoreLoopDemo />);
    fireEvent.click(screen.getByRole("button", { name: "进入数据中心" }));

    expect(screen.getByRole("img", { name: "招聘数据趋势图" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "查看职业匹配" }));
    expect(screen.getByRole("img", { name: "职业匹配占比图" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "查看标注分析" }));
    expect(screen.getByRole("img", { name: "标注分析状态图" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "查看数据明细查询" }));
    expect(screen.getByRole("table", { name: "数据明细查询演示表" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "查看数据字典" }));
    expect(screen.getByRole("list", { name: "数据字典演示列表" })).toBeTruthy();
  });

});
