import type { DashboardQueryResult, QueryError } from "../api";

type QueryResultPreview = {
  rows: Array<Record<string, unknown>>;
};

export type QueryStatus = "idle" | "loading" | "success" | "error";

export type QueryState<TResult extends QueryResultPreview = DashboardQueryResult> = {
  requestId: string | null;
  status: QueryStatus;
  result?: TResult;
  error?: QueryError;
};

export type QueryStateEvent<TResult extends QueryResultPreview = DashboardQueryResult> =
  | { type: "request-started"; requestId: string }
  | { type: "request-succeeded"; requestId: string; result: TResult }
  | { type: "request-failed"; requestId: string; message: string; code?: QueryError["code"] };

/**
 * Keeps rendered data stable during a request and ignores a completion from an
 * older request. A failure becomes the current state without discarding the
 * last successful result, so the caller can render an actionable error beside
 * the still-visible data.
 */
export function reduceQueryState<TResult extends QueryResultPreview>(
  state: QueryState<TResult>,
  event: QueryStateEvent<TResult>,
): QueryState<TResult> {
  if (event.type === "request-started") {
    return {
      requestId: event.requestId,
      status: "loading",
      result: state.result,
    };
  }

  if (event.type === "request-succeeded") {
    if (event.requestId !== state.requestId) {
      return state;
    }

    return {
      requestId: event.requestId,
      status: "success",
      result: event.result,
    };
  }

  if (state.status === "loading" && event.requestId !== state.requestId) {
    return state;
  }

  return {
    requestId: event.requestId,
    status: "error",
    result: state.result,
    error: {
      code: event.code ?? "query_failed",
      message: event.message,
      correlation_id: `cor-${event.requestId}`,
      retryable: event.code === "busy" || event.code === "timeout",
    },
  };
}
