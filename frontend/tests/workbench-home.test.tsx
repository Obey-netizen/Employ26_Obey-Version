import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import WorkbenchHomePage from "../app/workbench/page";

afterEach(cleanup);

describe("WorkbenchHomePage", () => {
  it("uses the Obey research-home double entry instead of the legacy workbench landing", () => {
    render(<WorkbenchHomePage />);

    expect(screen.getByRole("heading", { name: "选择数据中心或研究库，开始组织研究" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "创建研究，设置研究问题、数据范围和分析变量" })).toBeNull();
  });
});
