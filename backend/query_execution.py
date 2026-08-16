"""Server-only execution for audited dashboard query plans."""

from __future__ import annotations

from datetime import UTC, date, datetime
import secrets

from db import fetch_rows
from query_contracts import DashboardQueryRequest, DashboardQueryResult
from query_registry import QueryPlan

_REQUEST_TIMEOUT_MS = 4_000
_STATEMENT_TIMEOUT_MS = 2_500


def _default_period() -> dict[str, object]:
    today = date.today()
    return {"kind": "custom", "start": today, "end": today}


def _correlation_id() -> str:
    return "cor-" + secrets.token_hex(8)


def _build_filter_clause(
    plan: QueryPlan,
    request: DashboardQueryRequest,
) -> tuple[str, dict[str, object]]:
    clauses: list[str] = []
    params: dict[str, object] = {}

    for item in request.filters:
        binding = plan.filter_bindings[item.field]
        clauses.append(binding.sql_clause)
        params[binding.param_key] = list(item.values)

    return (" WHERE " + " AND ".join(clauses)) if clauses else "", params


def execute_dashboard_query(
    plan: QueryPlan,
    request: DashboardQueryRequest,
) -> DashboardQueryResult:
    where_sql, params = _build_filter_clause(plan, request)
    params["limit"] = request.page_size
    params["offset"] = (request.page - 1) * request.page_size

    sql = (
        f"SELECT {plan.label_column} AS label, {plan.value_column} AS value "
        f"FROM {plan.source_view}"
        f"{where_sql} "
        f"ORDER BY {plan.sort_sql[request.sort]} "
        "LIMIT :limit OFFSET :offset"
    )
    raw_rows = fetch_rows(
        sql,
        params,
        request_timeout_ms=_REQUEST_TIMEOUT_MS,
        statement_timeout_ms=_STATEMENT_TIMEOUT_MS,
    )
    rows = [{"label": row["label"], "value": int(row["value"])} for row in raw_rows]

    return DashboardQueryResult(
        rows=rows,
        period=request.period.model_dump(mode="python") if request.period else _default_period(),
        filters=[item.model_dump(mode="python") for item in request.filters],
        page=request.page,
        page_size=request.page_size,
        total=len(rows),
        data_updated_at=datetime.now(UTC),
        chart_data=rows,
        table_data=rows,
        correlation_id=_correlation_id(),
    )
