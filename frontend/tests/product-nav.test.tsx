import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/obey-demo",
}));

import { ProductNav } from "../components/product-nav";

afterEach(cleanup);

describe("ProductNav", () => {
  it("uses the five Obey top-level sections and marks the demo as data center", () => {
    render(<ProductNav />);

    const navigation = screen.getByRole("navigation", { name: "全局科研导航" });
    expect(navigation.textContent).toContain("研究首页");
    expect(navigation.textContent).toContain("研究库");
    expect(navigation.textContent).toContain("数据中心");
    expect(navigation.textContent).toContain("导出中心");
    expect(navigation.textContent).toContain("方法与质量");
    expect(navigation.textContent).not.toContain("数据目录");
    expect(screen.getByRole("link", { name: "打开数据中心" }).className).toContain("is-active");
  });
});
