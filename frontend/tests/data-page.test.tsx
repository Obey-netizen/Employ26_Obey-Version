// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import DataPage from "../app/data/page";

describe("/data", () => {
  it("starts by loading audited data-center capabilities instead of presenting demo values", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => undefined)));

    render(<DataPage />);

    expect(screen.getByText("正在读取已核验的数据中心能力…")).toBeVisible();
  });
});
