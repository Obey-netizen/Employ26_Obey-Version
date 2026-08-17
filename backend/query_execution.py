"""Server-only execution for audited dashboard query plans."""

from __future__ import annotations

import secrets
from time import monotonic

from city_mapping import normalize_guangdong_city
from db import fetch_rows
from query_contracts import DashboardQueryRequest, DashboardQueryResult
from query_registry import QueryPlan, UnsupportedCapability, resolve_plan

_REQUEST_TIMEOUT_MS = 4_000
_STATEMENT_TIMEOUT_MS = 2_500


def _correlation_id() -> str:
    return "cor-" + secrets.token_hex(8)


def _format_rows(plan: QueryPlan, raw_rows: list[dict[str, object]]) -> list[dict[str, object]]:
    if plan.registry_query == "records-by-standard-city-top":
        values: dict[str, int] = {}
        for row in raw_rows:
            raw_label = str(row[plan.label_column])
            city = normalize_guangdong_city(raw_label)
            label = f"{city.name}市" if city is not None else raw_label
            values[label] = values.get(label, 0) + int(row[plan.value_column])
        return [{"label": label, "value": value} for label, value in values.items()]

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


def _remaining_request_timeout_ms(deadline_at: float) -> int:
    remaining_ms = int((deadline_at - monotonic()) * 1000)
    if remaining_ms <= 0:
        raise TimeoutError("数据库请求超过允许的总时限")
    return remaining_ms


def execute_dashboard_query(
    plan: QueryPlan,
    request: DashboardQueryRequest,
) -> DashboardQueryResult:
    authoritative_plan = resolve_plan(request)
    if plan is not authoritative_plan:
        raise UnsupportedCapability("当前请求与已解析能力计划不一致")

    deadline_at = monotonic() + (_REQUEST_TIMEOUT_MS / 1000)
    params = {
        "limit": request.page_size,
        "offset": (request.page - 1) * request.page_size,
    }
    sort_key = request.sort
    if sort_key not in authoritative_plan.sort_sql:
        raise UnsupportedCapability(f"当前组合不支持排序：{sort_key}")

    select_columns = ", ".join(
        [authoritative_plan.label_column]
        + ([authoritative_plan.group_column] if authoritative_plan.group_column is not None else [])
        + [authoritative_plan.value_column]
    )
    sql = (
        f"SELECT {select_columns} "
        f"FROM {authoritative_plan.source_view} "
        f"ORDER BY {authoritative_plan.sort_sql[sort_key]} "
        "LIMIT :limit OFFSET :offset"
    )
    remaining_timeout_ms = _remaining_request_timeout_ms(deadline_at)
    raw_rows = fetch_rows(
        sql,
        params,
        request_timeout_ms=remaining_timeout_ms,
        statement_timeout_ms=min(_STATEMENT_TIMEOUT_MS, remaining_timeout_ms),
    )
    remaining_timeout_ms = _remaining_request_timeout_ms(deadline_at)
    count_rows = fetch_rows(
        f"SELECT COUNT(*) AS total FROM {authoritative_plan.source_view}",
        request_timeout_ms=remaining_timeout_ms,
        statement_timeout_ms=min(_STATEMENT_TIMEOUT_MS, remaining_timeout_ms),
    )
    total = int(count_rows[0]["total"]) if count_rows else 0
    rows = _format_rows(authoritative_plan, raw_rows)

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
