// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ExportConfigurator } from "../components/export-configurator";

describe("ExportConfigurator", () => {
  it("advertises verified CSV and XLSX while keeping unverified document formats hidden", () => {
    render(<ExportConfigurator />);

    expect(screen.getByText("当前可下载格式：冻结分析块 CSV 与 XLSX")).toBeVisible();
    expect(screen.getByText(/PDF、Word、ZIP 与 Markdown 尚未完成/)).toBeVisible();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /创建导出任务/ })).not.toBeInTheDocument();
  });
});
