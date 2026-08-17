// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ExportJobList } from "../components/export-job-list";

describe("ExportJobList", () => {
  it("does not expose a download link while a job is unfinished", () => {
    render(<ExportJobList jobs={[{
      id: "job-1", format: "csv", stage: "generating", created_at: "2026-08-16T00:00:00Z",
      expires_at: "2026-08-23T00:00:00Z", parent_job_id: null,
    }]} />);

    expect(screen.getByText("正在生成")).toBeVisible();
    expect(screen.queryByRole("link", { name: "下载" })).not.toBeInTheDocument();
  });

  it("requests authorization before exposing a completed download", () => {
    const requestDownload = vi.fn();
    render(<ExportJobList jobs={[{
      id: "job-2", format: "csv", stage: "completed", created_at: "2026-08-16T00:00:00Z",
      expires_at: "2026-08-23T00:00:00Z", parent_job_id: null,
    }]} onRequestDownload={requestDownload} />);

    expect(screen.queryByRole("link", { name: "下载 CSV" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "获取 CSV 下载链接" }));
    expect(requestDownload).toHaveBeenCalledTimes(1);
  });
});
