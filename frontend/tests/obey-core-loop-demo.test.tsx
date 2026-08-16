import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ObeyCoreLoopDemo } from "../components/obey-core-loop-demo";

afterEach(cleanup);

describe("ObeyCoreLoopDemo", () => {
  it("opens on the two-entry research home", () => {
    render(<ObeyCoreLoopDemo />);

    expect(screen.getByRole("heading", { name: "选择数据中心或研究库，开始组织研究" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "进入数据中心" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "查看研究库 Demo" })).toBeTruthy();
  });

  it("shows eight boards and only hiring opens the query demo", () => {
    render(<ObeyCoreLoopDemo />);

    fireEvent.click(screen.getByRole("button", { name: "进入数据中心" }));

    expect(screen.getByRole("navigation", { name: "数据中心分析板块" }).querySelectorAll("button")).toHaveLength(8);

    fireEvent.click(screen.getByRole("button", { name: "查看招聘数据 Demo" }));

    expect(screen.getByRole("heading", { name: "招聘数据" })).toBeTruthy();
  });

  it("updates the data-center preview when a vertical board navigation item is selected", () => {
    render(<ObeyCoreLoopDemo />);

    fireEvent.click(screen.getByRole("button", { name: "进入数据中心" }));

    expect(screen.getByRole("navigation", { name: "数据中心分析板块" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "招聘数据" })).toBeTruthy();
    expect(screen.getByText("2026 年上半年 · 广州、深圳、佛山 · 制造业")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "选择技能需求" }));

    expect(screen.getByRole("heading", { name: "技能需求" })).toBeTruthy();
    expect(screen.getByText("Demo 预览仅用于确认信息架构，不代表正式查询结果。" )).toBeTruthy();
    expect(screen.queryByRole("button", { name: "查看招聘数据 Demo" })).toBeNull();
  });

  it("applies conditions only after the explicit query action", () => {
    render(<ObeyCoreLoopDemo />);

    fireEvent.click(screen.getByRole("button", { name: "进入数据中心" }));
    fireEvent.click(screen.getByRole("button", { name: "查看招聘数据 Demo" }));

    expect(screen.getByText("查询条件已修改，点击“查询数据”更新图表")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "查询数据" }));

    expect(screen.getByText(/图表已根据当前查询条件更新/)).toBeTruthy();
    expect(screen.getByText("界面演示数据，不代表正式查询结果")).toBeTruthy();
  });

  it("requires an analysis block before showing local join feedback", () => {
    render(<ObeyCoreLoopDemo />);

    fireEvent.click(screen.getByRole("button", { name: "进入数据中心" }));
    fireEvent.click(screen.getByRole("button", { name: "查看招聘数据 Demo" }));
    fireEvent.click(screen.getByRole("button", { name: "查询数据" }));

    expect(screen.getByRole<HTMLButtonElement>("button", { name: "加入研究" }).disabled).toBe(true);

    fireEvent.click(screen.getByRole("checkbox", { name: "选择招聘信息记录概览" }));
    fireEvent.click(screen.getByRole("button", { name: "加入研究" }));

    expect(screen.getByRole("status").textContent).toContain("已将 1 个分析块加入研究 Demo");
    expect(screen.getByText("本次操作不会创建或保存真实研究。")).toBeTruthy();
  });
});
