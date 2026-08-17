// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ResearchAnalysisBlocks } from "../components/research-analysis-blocks";
import type { AnalysisBlock } from "../lib/analysis-block";

const block: AnalysisBlock = {
  id: "blk-1", kind: "query-result", title: "广东城市招聘量", userNote: "初始说明",
  createdAt: "2026-08-16T00:00:00Z", revision: 1,
  queryReference: { period: null, filters: [], dataUpdatedAt: null, correlationId: "cor-analysis-block" },
  tableReference: { rows: [{ label: "深圳市", value: 12 }] },
  chartReference: { rows: [{ label: "深圳市", value: 12 }] },
};

afterEach(cleanup);

describe("ResearchAnalysisBlocks", () => {
  it("edits and removes only FastAPI-owned analysis blocks", async () => {
    const request = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === "PATCH") return new Response(JSON.stringify({ ...block, title: "已复核招聘量", revision: 2 }), { status: 200 });
      if (init?.method === "DELETE") return new Response(JSON.stringify({ items: [] }), { status: 200 });
      throw new Error(`unexpected request ${url}`);
    }) as unknown as typeof fetch;
    render(<ResearchAnalysisBlocks researchId="research-123" initialItems={[block]} request={request} />);

    expect(screen.queryByRole("link", { name: "下载 CSV：广东城市招聘量" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "编辑分析块：广东城市招聘量" }));
    fireEvent.change(screen.getByLabelText("分析块标题"), { target: { value: "已复核招聘量" } });
    fireEvent.click(screen.getByRole("button", { name: "保存分析块" }));
    await waitFor(() => expect(screen.getByText("已复核招聘量")).toBeVisible());
    expect(request).toHaveBeenCalledWith(
      "/api/research/research-123/blocks/blk-1",
      expect.objectContaining({ method: "PATCH" }),
    );

    fireEvent.click(screen.getByRole("button", { name: "删除分析块：已复核招聘量" }));
    await waitFor(() => expect(screen.getByText("当前研究尚未保存服务端冻结分析块。")).toBeVisible());
  });

  it("creates a CSV export job and requests a separate download authorization", async () => {
    const request = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/exports/jobs") return new Response(JSON.stringify({
        id: "job-1", format: "csv", stage: "completed", created_at: "2026-08-16T00:00:00Z",
        expires_at: "2026-08-23T00:00:00Z", parent_job_id: null,
      }), { status: 201 });
      if (url === "/api/exports/jobs/job-1/download-authorization" && init?.method === "POST") {
        return new Response(JSON.stringify({ download_url: "/api/exports/downloads/dl-token" }), { status: 201 });
      }
      throw new Error(`unexpected request ${url}`);
    }) as unknown as typeof fetch;
    render(<ResearchAnalysisBlocks researchId="research-123" initialItems={[block]} request={request} />);

    expect(screen.queryByRole("link", { name: "下载 CSV：广东城市招聘量" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "创建 CSV 导出任务" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "获取 CSV 下载链接" })).toBeVisible());
    expect(request).toHaveBeenCalledWith("/api/exports/jobs", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ research_id: "research-123", block_id: "blk-1", format: "csv" }),
    }));
    fireEvent.click(screen.getByRole("button", { name: "获取 CSV 下载链接" }));
    await waitFor(() => expect(screen.getByRole("link", { name: "下载 CSV" })).toHaveAttribute("href", "/api/exports/downloads/dl-token"));
  });

  it("creates a Markdown export job and does not expose a download before authorization", async () => {
    const request = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/exports/jobs") return new Response(JSON.stringify({
        id: "job-markdown", format: "markdown", stage: "completed", created_at: "2026-08-16T00:00:00Z",
        expires_at: "2026-08-23T00:00:00Z", parent_job_id: null,
      }), { status: 201 });
      if (url === "/api/exports/jobs/job-markdown/download-authorization" && init?.method === "POST") {
        return new Response(JSON.stringify({ download_url: "/api/exports/downloads/dl-markdown" }), { status: 201 });
      }
      throw new Error(`unexpected request ${url}`);
    }) as unknown as typeof fetch;
    render(<ResearchAnalysisBlocks researchId="research-123" initialItems={[block]} request={request} />);

    fireEvent.click(screen.getByRole("button", { name: "创建 Markdown 导出任务" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "获取 MARKDOWN 下载链接" })).toBeVisible());
    expect(screen.queryByRole("link", { name: "下载 MARKDOWN" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "获取 MARKDOWN 下载链接" }));
    await waitFor(() => expect(screen.getByRole("link", { name: "下载 MARKDOWN" })).toHaveAttribute("href", "/api/exports/downloads/dl-markdown"));
  });

  it("offers only Markdown, CSV, and PDF through the server-owned job request", async () => {
    const request = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/exports/jobs" && init?.method === "POST") {
        const { format } = JSON.parse(String(init.body));
        return new Response(JSON.stringify({ id: `job-${format}`, format, stage: "completed", created_at: "2026-08-16T00:00:00Z", expires_at: "2026-08-23T00:00:00Z", parent_job_id: null }), { status: 201 });
      }
      throw new Error(`unexpected request ${url}`);
    }) as unknown as typeof fetch;
    render(<ResearchAnalysisBlocks researchId="research-123" initialItems={[block]} request={request} />);

    expect(screen.queryByRole("button", { name: "创建 XLSX 导出任务" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "创建 Word 导出任务" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "创建 ZIP 导出任务" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "创建 Markdown 导出任务" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "创建 PDF 导出任务" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "创建 PDF 导出任务" }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  });
});
