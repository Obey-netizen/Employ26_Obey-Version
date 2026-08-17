// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExportConfigurator } from "../components/export-configurator";

const userEvent = {
  async selectOptions(select: HTMLElement, value: string) {
    fireEvent.change(select, { target: { value } });
  },
  async click(element: Element) {
    fireEvent.click(element);
  },
};

const frozenBlock = {
  id: "blk-1",
  kind: "query-result",
  title: "广东城市招聘量",
  userNote: "仅使用服务端冻结结果。",
  createdAt: "2026-08-17T08:30:00Z",
  revision: 1,
  queryReference: { period: null, filters: [], dataUpdatedAt: null, correlationId: "cor-1" },
  tableReference: { rows: [{ label: "深圳市", value: 12 }] },
  chartReference: { rows: [{ label: "深圳市", value: 12 }] },
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ExportConfigurator", () => {
  it("shows an empty research state without enabling export creation", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ items: [] }), { status: 200 })));

    render(<ExportConfigurator />);

    expect(screen.getByRole("button", { name: "创建导出任务" })).toBeDisabled();
    expect(await screen.findByText("当前没有可选择的研究")).toBeVisible();
  });

  it("creates one Markdown, CSV, and PDF job from the selected server-frozen block", async () => {
    const postBodies: unknown[] = [];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/research-api/research") {
        return new Response(JSON.stringify({ items: [{ id: "r1", name: "广东招聘研究" }] }), { status: 200 });
      }
      if (url === "/api/research/r1/blocks") {
        return new Response(JSON.stringify({ items: [frozenBlock] }), { status: 200 });
      }
      if (url === "/api/exports/jobs" && init?.method === "POST") {
        const body = JSON.parse(String(init.body));
        postBodies.push(body);
        return new Response(JSON.stringify({
          id: `job-${body.format}`,
          format: body.format,
          stage: "completed",
          created_at: "2026-08-17T09:00:00Z",
          expires_at: "2026-08-24T09:00:00Z",
          parent_job_id: null,
        }), { status: 201 });
      }
      if (url === "/api/exports/jobs/job-markdown/download-authorization" && init?.method === "POST") {
        return new Response(JSON.stringify({ download_url: "/api/exports/downloads/dl-markdown" }), { status: 201 });
      }
      throw new Error(`unexpected request: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<ExportConfigurator />);

    const create = screen.getByRole("button", { name: "创建导出任务" });
    expect(create).toBeDisabled();
    await screen.findByRole("option", { name: "广东招聘研究" });

    await userEvent.selectOptions(screen.getByLabelText("来源研究"), "r1");
    expect(create).toBeDisabled();
    await screen.findByRole("option", { name: "广东城市招聘量" });

    await userEvent.selectOptions(screen.getByLabelText("服务端冻结分析块"), "blk-1");
    expect(create).toBeDisabled();
    await userEvent.click(screen.getByRole("checkbox", { name: "Markdown" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "CSV" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "PDF" }));
    expect(create).toBeEnabled();

    await userEvent.click(create);

    await waitFor(() => expect(postBodies).toEqual([
      { research_id: "r1", block_id: "blk-1", format: "markdown" },
      { research_id: "r1", block_id: "blk-1", format: "csv" },
      { research_id: "r1", block_id: "blk-1", format: "pdf" },
    ]));
    expect(await screen.findAllByText("已生成，可获取下载链接")).toHaveLength(3);
    expect(screen.queryByRole("link", { name: "下载 MARKDOWN" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "获取 MARKDOWN 下载链接" }));
    expect(await screen.findByRole("link", { name: "下载 MARKDOWN" })).toHaveAttribute("href", "/api/exports/downloads/dl-markdown");
  });

  it("retains successful jobs and reports formats that could not be created", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/research-api/research") {
        return new Response(JSON.stringify({ items: [{ id: "r1", name: "广东招聘研究" }] }), { status: 200 });
      }
      if (url === "/api/research/r1/blocks") {
        return new Response(JSON.stringify({ items: [frozenBlock] }), { status: 200 });
      }
      if (url === "/api/exports/jobs" && init?.method === "POST") {
        const { format } = JSON.parse(String(init.body));
        if (format === "markdown") {
          return new Response(JSON.stringify({
            id: "job-markdown", format, stage: "completed", created_at: "2026-08-17T09:00:00Z",
            expires_at: "2026-08-24T09:00:00Z", parent_job_id: null,
          }), { status: 201 });
        }
        return new Response(JSON.stringify({ detail: "PDF generation unavailable" }), { status: 503 });
      }
      throw new Error(`unexpected request: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<ExportConfigurator />);

    await screen.findByRole("option", { name: "广东招聘研究" });
    await userEvent.selectOptions(screen.getByLabelText("来源研究"), "r1");
    await screen.findByRole("option", { name: "广东城市招聘量" });
    await userEvent.selectOptions(screen.getByLabelText("服务端冻结分析块"), "blk-1");
    await userEvent.click(screen.getByRole("checkbox", { name: "Markdown" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "PDF" }));
    await userEvent.click(screen.getByRole("button", { name: "创建导出任务" }));

    expect(await screen.findByRole("button", { name: "获取 MARKDOWN 下载链接" })).toBeVisible();
    expect(await screen.findByRole("alert")).toHaveTextContent("PDF 导出任务创建失败，冻结分析块没有改变。请重试。");
  });
});
