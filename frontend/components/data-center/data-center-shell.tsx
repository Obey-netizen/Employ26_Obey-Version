"use client";

import { useMemo, useState } from "react";
import type {
  AppliedFilter,
  DashboardCapabilityDefinition,
  DashboardCapabilityPayload,
  DashboardQueryRequest,
  DashboardQueryResult,
} from "../../lib/api";
import { reduceQueryState, type QueryState } from "../../lib/data-center/query-state";
import { createAnalysisBlock, type AnalysisBlock } from "../../lib/analysis-block";

type DataCenterShellProps = {
  capabilities: DashboardCapabilityPayload[];
  initialResult?: DashboardQueryResult;
  fetchQuery?: (request: DashboardQueryRequest) => Promise<DashboardQueryResult>;
  onCreateAnalysisBlock?: (block: AnalysisBlock) => void;
};

async function postPublicQuery(request: DashboardQueryRequest): Promise<DashboardQueryResult> {
  const response = await fetch("/api/data-center/query", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    throw new Error("图表更新失败，当前仍显示上一次查询结果");
  }

  return response.json() as Promise<DashboardQueryResult>;
}

function makeRequest(
  boardId: DashboardQueryRequest["board_id"],
  capability: DashboardCapabilityDefinition,
  filters: AppliedFilter[],
): DashboardQueryRequest {
  return {
    board_id: boardId,
    metric_id: capability.metric_id,
    period: null,
    filters,
    group_by: capability.group_by_id,
    sort: capability.supported_sorts[0] ?? "-value",
    page: 1,
    page_size: 20,
    chart_selection: capability.supported_charts.length ? capability.supported_charts : ["table"],
  };
}

function rowValue(row: DashboardQueryResult["table_data"][number], key: string): string {
  const value = row[key];
  return value === null || value === undefined ? "—" : String(value);
}

export function DataCenterShell({
  capabilities,
  initialResult,
  fetchQuery = postPublicQuery,
  onCreateAnalysisBlock,
}: DataCenterShellProps) {
  const initialBoard = capabilities.find((item) => item.capabilities.length > 0) ?? capabilities[0];
  const [boardId, setBoardId] = useState<DashboardQueryRequest["board_id"]>(initialBoard?.board_id ?? "jobs");
  const board = capabilities.find((item) => item.board_id === boardId) ?? initialBoard;
  const capability = board?.capabilities[0];
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [state, setState] = useState<QueryState>({
    requestId: null,
    status: initialResult ? "success" : "idle",
    result: initialResult,
  });
  const appliedFilters = useMemo(() => capability?.filters.flatMap((filter) => {
    const value = filterValues[filter.field]?.trim();
    return value ? [{ field: filter.field, label: filter.label, values: [value] }] : [];
  }) ?? [], [capability, filterValues]);

  if (!board) {
    return <section aria-label="数据中心"><p role="status">当前没有已核验的分析能力可供查询。</p></section>;
  }

  const queryChanged = Boolean(capability) && state.status !== "loading" && JSON.stringify(appliedFilters) !== JSON.stringify(state.result?.filters ?? []);
  const tableRows = state.result?.table_data ?? [];
  const columns = tableRows.length ? Object.keys(tableRows[0]) : [];

  async function submitQuery() {
    if (!capability) return;
    const requestId = `${Date.now()}`;
    const request = makeRequest(board.board_id, capability, appliedFilters);
    setState((previous) => reduceQueryState(previous, { type: "request-started", requestId }));
    try {
      const result = await fetchQuery(request);
      setState((previous) => reduceQueryState(previous, { type: "request-succeeded", requestId, result }));
    } catch {
      setState((previous) => reduceQueryState(previous, {
        type: "request-failed",
        requestId,
        message: "图表更新失败，当前仍显示上一次查询结果",
      }));
    }
  }

  return (
    <section className="data-center-shell" aria-labelledby="data-center-title">
      <header>
        <p className="eyebrow">数据中心</p>
        <h1 id="data-center-title">查看已核验的招聘数据分析结果</h1>
        <p>仅展示已登记的查询能力；尚未核验的字段、来源和技术细节不会出现在此处。</p>
      </header>

      <div className="data-center-layout">
        <nav aria-label="数据中心分析板块">
          {capabilities.map((item) => (
            <button
              aria-current={item.board_id === board.board_id ? "page" : undefined}
              className={item.board_id === board.board_id ? "is-selected" : ""}
              disabled={item.capabilities.length === 0}
              key={item.board_id}
              onClick={() => setBoardId(item.board_id)}
              type="button"
            >
              <strong>{item.title}</strong><span>查看数据</span>
            </button>
          ))}
        </nav>

        <div className="data-center-result">
          <h2>{board.title}</h2>
          {capability ? <><p>{capability.description}</p>
          <form onSubmit={(event) => { event.preventDefault(); void submitQuery(); }}>
            {capability.filters.map((filter) => (
              <label key={filter.field}>
                <span>{filter.label}</span>
                <input
                  onChange={(event) => setFilterValues((previous) => ({ ...previous, [filter.field]: event.target.value }))}
                  value={filterValues[filter.field] ?? ""}
                />
              </label>
            ))}
            <button type="submit">查询数据</button>
          </form></> : <p role="status">该板块尚无已核验的正式查询能力，当前不提供演示数据。</p>}

          {state.status === "loading" ? <p role="status">查询条件已修改，图表加载中</p> : null}
          {state.status === "error" ? <p role="alert">{state.error?.message}</p> : null}
          {queryChanged ? <p role="status">查询条件已修改，点击“查询数据”更新图表</p> : null}

          {state.status === "success" && state.result && onCreateAnalysisBlock ? (
            <button type="button" onClick={() => onCreateAnalysisBlock(createAnalysisBlock(state))}>加入研究分析块</button>
          ) : null}

          {tableRows.length ? (
            <table>
              <caption>与当前查询结果一致的数据表</caption>
              <thead><tr>{columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
              <tbody>{tableRows.map((row, index) => <tr key={`${index}-${row.label ?? "row"}`}>{columns.map((column) => <td key={column}>{rowValue(row, column)}</td>)}</tr>)}</tbody>
            </table>
          ) : <p role="status">尚未获得可显示的查询结果。</p>}
        </div>
      </div>
    </section>
  );
}
