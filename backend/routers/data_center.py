"""Public data-center capability and query routes.

The browser receives only audited labels, capability identifiers, and aggregated
results. Source objects and SQL resolution remain inside ``query_registry``.
"""

from __future__ import annotations

import secrets
from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request

from frozen_query_sources import FrozenQuerySourceStore
from query_contracts import DashboardQueryRequest, DashboardQueryResult, QueryError
from query_execution import execute_dashboard_query
from query_registry import (
    QueryPlan,
    UnsupportedCapability,
    public_capability_catalog,
    public_capability_payload,
    resolve_plan,
)

router = APIRouter(prefix="/api/data-center", tags=["data-center"])

QueryExecutor = Callable[[QueryPlan, DashboardQueryRequest], DashboardQueryResult]
_fallback_source_store = FrozenQuerySourceStore()


def get_executor() -> QueryExecutor:
    """Inject the real executor; tests replace it without a database connection."""

    return execute_dashboard_query


def get_source_store(request: Request) -> FrozenQuerySourceStore:
    """Use the application-owned local test-space store, with an in-memory test fallback."""

    return getattr(request.app.state, "frozen_query_sources", _fallback_source_store)


def _public_error(code: str, message: str, retryable: bool = False) -> dict[str, Any]:
    error = QueryError(
        code=code,  # type: ignore[arg-type]
        message=message,
        correlation_id="cor-" + secrets.token_hex(8),
        retryable=retryable,
    )
    return error.model_dump(mode="json")


@router.get("/capabilities")
def capability_catalog() -> list[dict[str, object]]:
    """Return all eight product boards; unverified boards have no public capabilities."""

    return public_capability_catalog()


@router.get("/capabilities/{board_id}")
def capabilities(board_id: str) -> dict[str, object]:
    """Return browser-safe, audited capability metadata for one board."""

    try:
        return public_capability_payload(board_id)
    except UnsupportedCapability as exc:
        raise HTTPException(
            status_code=404,
            detail=_public_error("unsupported_capability", "当前板块没有已核验的查询能力"),
        ) from exc


@router.post("/query", response_model=DashboardQueryResult)
def query(
    request: DashboardQueryRequest,
    executor: QueryExecutor = Depends(get_executor),
    source_store: FrozenQuerySourceStore = Depends(get_source_store),
) -> DashboardQueryResult:
    """Execute a registered public query without accepting physical SQL metadata."""

    try:
        plan = resolve_plan(request)
        result = executor(plan, request)
        return result.model_copy(update={"frozen_source_id": source_store.freeze(result)})
    except UnsupportedCapability as exc:
        raise HTTPException(
            status_code=422,
            detail=_public_error("unsupported_capability", "当前查询条件不受已核验能力支持"),
        ) from exc
    except TimeoutError as exc:
        raise HTTPException(
            status_code=504,
            detail=_public_error("timeout", "查询等待时间过长，当前仍显示上一次查询结果", retryable=True),
        ) from exc
