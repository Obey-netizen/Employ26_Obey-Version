// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import LandingPage from "../app/page";

vi.mock("../components/environment-banner", () => ({
  EnvironmentBanner: () => null,
}));

describe("landing page", () => {
  it("routes researchers to the audited data center and research library", () => {
    render(<LandingPage />);

    expect(screen.getByRole("link", { name: /进入数据中心/ })).toHaveAttribute("href", "/data");
    expect(screen.getByRole("link", { name: /查看研究库/ })).toHaveAttribute("href", "/research");
  });
});
