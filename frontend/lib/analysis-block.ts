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

export type AnalysisBlockPatch = Pick<AnalysisBlockOptions, "title" | "userNote">;

export type AnalysisBlockRevisionOutcome =
  | { code: "updated"; block: AnalysisBlock }
  | { code: "revision_conflict"; current: AnalysisBlock; recoverableInput: AnalysisBlockPatch };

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

export function reviseAnalysisBlock(
  block: AnalysisBlock,
  patch: AnalysisBlockPatch,
  expectedRevision: number,
): AnalysisBlockRevisionOutcome {
  if (block.revision !== expectedRevision) {
    return { code: "revision_conflict", current: block, recoverableInput: patch };
  }

  return {
    code: "updated",
    block: {
      ...block,
      title: patch.title?.trim() || block.title,
      userNote: patch.userNote?.trim() ?? block.userNote,
      revision: block.revision + 1,
    },
  };
}

export function removeAnalysisBlock(blocks: AnalysisBlock[], blockId: string): AnalysisBlock[] {
  return blocks.filter((block) => block.id !== blockId);
}
