"""Server-only execution for audited dashboard query plans."""

from __future__ import annotations

import secrets

from db import fetch_rows
from query_contracts import DashboardQueryRequest, DashboardQueryResult
from query_registry import QueryPlan, UnsupportedCapability, validate_request_against_plan

_REQUEST_TIMEOUT_MS = 4_000
_STATEMENT_TIMEOUT_MS = 2_500


def _correlation_id() -> str:
    return "cor-" + secrets.token_hex(8)


def _format_rows(plan: QueryPlan, raw_rows: list[dict[str, object]]) -> list[dict[str, object]]:
    rows: list[dict[str, object]] = []
    for row in raw_rows:
        item: dict[str, object] = {
            "label": row[plan.label_column],
            "value": int(row[plan.value_column]),
        }
        if plan.group_column is not None:
            item["group"] = row[plan.group_column]
        rows.append(item)
    return rows


def execute_dashboard_query(
    plan: QueryPlan,
    request: DashboardQueryRequest,
) -> DashboardQueryResult:
    validate_request_against_plan(plan, request)
    params = {
        "limit": request.page_size,
        "offset": (request.page - 1) * request.page_size,
    }
    sort_key = request.sort
    if sort_key not in plan.sort_sql:
        raise UnsupportedCapability(f"当前组合不支持排序：{sort_key}")

    select_columns = ", ".join(
        [plan.label_column]
        + ([plan.group_column] if plan.group_column is not None else [])
        + [plan.value_column]
    )
    sql = (
        f"SELECT {select_columns} "
        f"FROM {plan.source_view} "
        f"ORDER BY {plan.sort_sql[sort_key]} "
        "LIMIT :limit OFFSET :offset"
    )
    raw_rows = fetch_rows(
        sql,
        params,
        request_timeout_ms=_REQUEST_TIMEOUT_MS,
        statement_timeout_ms=_STATEMENT_TIMEOUT_MS,
    )
    count_rows = fetch_rows(
        f"SELECT COUNT(*) AS total FROM {plan.source_view}",
        request_timeout_ms=_REQUEST_TIMEOUT_MS,
        statement_timeout_ms=_STATEMENT_TIMEOUT_MS,
    )
    total = int(count_rows[0]["total"]) if count_rows else 0
    rows = _format_rows(plan, raw_rows)

    return DashboardQueryResult(
        rows=rows,
        period=None,
        filters=[],
        page=request.page,
        page_size=request.page_size,
        total=total,
        data_updated_at=None,
        chart_data=rows,
        table_data=rows,
        correlation_id=_correlation_id(),
    )
