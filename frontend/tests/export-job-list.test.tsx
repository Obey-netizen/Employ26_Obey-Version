// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ExportJobList } from "../components/export-job-list";

describe("ExportJobList", () => {
  it("keeps completed Markdown, CSV, and PDF downloads hidden until authorization", () => {
    const requestDownload = vi.fn();
    render(<ExportJobList jobs={[
      { id: "job-markdown", format: "markdown", stage: "completed", created_at: "2026-08-17T09:00:00Z", expires_at: "2026-08-24T09:00:00Z", parent_job_id: null },
      { id: "job-csv", format: "csv", stage: "completed", created_at: "2026-08-17T09:00:00Z", expires_at: "2026-08-24T09:00:00Z", parent_job_id: null },
      { id: "job-pdf", format: "pdf", stage: "completed", created_at: "2026-08-17T09:00:00Z", expires_at: "2026-08-24T09:00:00Z", parent_job_id: null },
    ]} onRequestDownload={requestDownload} />);

    expect(screen.getAllByText("已生成，可获取下载链接")).toHaveLength(3);
    expect(screen.queryByRole("link", { name: /下载/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "获取 PDF 下载链接" }));
    expect(requestDownload).toHaveBeenCalledWith(expect.objectContaining({ id: "job-pdf", format: "pdf" }));
  });
});
