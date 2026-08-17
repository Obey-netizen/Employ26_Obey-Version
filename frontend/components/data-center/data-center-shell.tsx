"use client";

import { useMemo, useRef, useState } from "react";
import type {
  AppliedFilter,
  DashboardCapabilityDefinition,
  DashboardCapabilityPayload,
  DashboardQueryRequest,
  DashboardQueryResult,
  GuangdongCitySpec,
} from "../../lib/api";
import { GuangdongCityMap, type GuangdongCityGeoJson } from "./guangdong-city-map";
import { buildGuangdongCityMapRows } from "../../lib/data-center/guangdong-city-map";
import { reduceQueryState, type QueryState } from "../../lib/data-center/query-state";

type DataCenterShellProps = {
  capabilities: DashboardCapabilityPayload[];
  initialResult?: DashboardQueryResult;
  initialResultMetricId?: string;
  cities?: GuangdongCitySpec[];
  geojson?: GuangdongCityGeoJson;
  mapUnavailableReason?: string;
  fetchQuery?: (request: DashboardQueryRequest) => Promise<DashboardQueryResult>;
  onSaveFrozenSource?: (sourceId: string) => void;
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
  initialResultMetricId,
  cities,
  geojson,
  mapUnavailableReason,
  fetchQuery = postPublicQuery,
  onSaveFrozenSource,
}: DataCenterShellProps) {
  const initialBoard = capabilities.find((item) => item.capabilities.length > 0) ?? capabilities[0];
  const [boardId, setBoardId] = useState<DashboardQueryRequest["board_id"]>(initialBoard?.board_id ?? "jobs");
  const board = capabilities.find((item) => item.board_id === boardId) ?? initialBoard;
  const [capabilityMetricId, setCapabilityMetricId] = useState(initialBoard?.capabilities[0]?.metric_id ?? "");
  const capability = board?.capabilities.find((item) => item.metric_id === capabilityMetricId) ?? board?.capabilities[0];
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [state, setState] = useState<QueryState>({
    requestId: null,
    status: initialResult ? "success" : "idle",
    result: initialResult,
  });
  const [lastSuccessfulMetricId, setLastSuccessfulMetricId] = useState<string | undefined>(initialResultMetricId);
  const [selectedCityCode, setSelectedCityCode] = useState<string | null>(null);
  const latestRequestId = useRef<string | null>(null);
  const appliedFilters = useMemo(() => capability?.filters.flatMap((filter) => {
    const value = filterValues[filter.field]?.trim();
    return value ? [{ field: filter.field, label: filter.label, values: [value] }] : [];
  }) ?? [], [capability, filterValues]);
  const queryChanged = Boolean(capability) && state.status !== "loading" && JSON.stringify(appliedFilters) !== JSON.stringify(state.result?.filters ?? []);
  const shouldRenderCityMap = Boolean(
    state.result && cities && geojson
    && board?.board_id === "jobs"
    && capability?.metric_id === "jobs_records_by_standard_city_top"
    && lastSuccessfulMetricId === "jobs_records_by_standard_city_top",
  );
  const cityMapModel = useMemo(() => {
    if (!shouldRenderCityMap || !cities) return { rows: null, error: null };
    try {
      return { rows: buildGuangdongCityMapRows(cities, state.result!.table_data), error: null };
    } catch (error) {
      return { rows: null, error: error instanceof Error ? error.message : "城市结果无法用于地图" };
    }
  }, [cities, shouldRenderCityMap, state.result]);

  if (!board) {
    return <section aria-label="数据中心"><p role="status">当前没有已核验的分析能力可供查询。</p></section>;
  }

  const tableRows = state.result?.table_data ?? [];
  const columns = tableRows.length ? Object.keys(tableRows[0]) : [];
  const cityRows = cityMapModel.rows;
  const cityMapIsStale = state.status === "loading" || state.status === "error" || queryChanged;
  const cityMapExpected = Boolean(
    state.result && board.board_id === "jobs" && capability?.metric_id === "jobs_records_by_standard_city_top"
    && lastSuccessfulMetricId === "jobs_records_by_standard_city_top",
  );

  async function submitQuery() {
    if (!capability) return;
    const requestId = `${Date.now()}`;
    const request = makeRequest(board.board_id, capability, appliedFilters);
    latestRequestId.current = requestId;
    setState((previous) => reduceQueryState(previous, { type: "request-started", requestId }));
    try {
      const result = await fetchQuery(request);
      if (latestRequestId.current === requestId) setLastSuccessfulMetricId(capability.metric_id);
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
              onClick={() => {
                setBoardId(item.board_id);
                setCapabilityMetricId(item.capabilities[0]?.metric_id ?? "");
                setSelectedCityCode(null);
              }}
              type="button"
            >
              <strong>{item.title}</strong><span>查看数据</span>
            </button>
          ))}
        </nav>

        <div className="data-center-result">
          <h2>{board.title}</h2>
          {board.capabilities.length > 1 ? <div className="data-center-capability-picker" aria-label="已登记查询能力">
            {board.capabilities.map((item) => <button
              aria-pressed={item.metric_id === capability?.metric_id}
              key={item.metric_id}
              onClick={() => { setCapabilityMetricId(item.metric_id); setSelectedCityCode(null); }}
              type="button"
            >{item.title}</button>)}
          </div> : null}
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

          {state.status === "success" && state.result?.frozen_source_id && onSaveFrozenSource ? (
            <button type="button" onClick={() => onSaveFrozenSource(state.result!.frozen_source_id!)}>加入研究分析块</button>
          ) : null}

          {cityRows && geojson ? <GuangdongCityMap cities={cityRows} geojson={geojson} isStale={cityMapIsStale} selectedCityCode={selectedCityCode} onCitySelect={setSelectedCityCode} /> : null}
          {cityMapExpected && cityMapModel.error ? <p role="alert">城市地图无法显示：当前结果包含未登记城市标签。</p> : null}
          {cityMapExpected && mapUnavailableReason ? <p role="status">{mapUnavailableReason}</p> : null}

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
