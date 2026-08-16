import type { CanonicalPeriod, DashboardQueryRow, DashboardQueryResult } from "./api";
import type { QueryState } from "./data-center/query-state";

export interface AnalysisBlock {
  id: string;
  kind: "query-result";
  title: string;
  userNote: string;
  createdAt: string;
  revision: number;
  queryReference: {
    period: CanonicalPeriod | null;
    filters: DashboardQueryResult["filters"];
    dataUpdatedAt: string | null;
    correlationId: string;
  };
  tableReference: { rows: DashboardQueryRow[] };
  chartReference: { rows: DashboardQueryRow[] };
}

export interface AnalysisBlockOptions {
  title?: string;
  userNote?: string;
}

function cloneRows(rows: DashboardQueryRow[]): DashboardQueryRow[] {
  return structuredClone(rows);
}

export function createAnalysisBlock(
  state: QueryState,
  options: AnalysisBlockOptions = {},
): AnalysisBlock {
  if (state.status !== "success" || !state.result) {
    throw new Error("A successful query is required before creating an analysis block");
  }

  const result = state.result;
  return {
    id: crypto.randomUUID(),
    kind: "query-result",
    title: options.title?.trim() || "已冻结查询结果",
    userNote: options.userNote?.trim() || "",
    createdAt: new Date().toISOString(),
    revision: 1,
    queryReference: {
      period: structuredClone(result.period),
      filters: structuredClone(result.filters),
      dataUpdatedAt: result.data_updated_at,
      correlationId: result.correlation_id,
    },
    tableReference: { rows: cloneRows(result.table_data) },
    chartReference: { rows: cloneRows(result.chart_data) },
  };
}
