"""Public data-center capability and query routes.

The browser receives only audited labels, capability identifiers, and aggregated
results. Source objects and SQL resolution remain inside ``query_registry``.
"""

from __future__ import annotations

import secrets
from collections.abc import Callable
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request

from cache import TTLCache
from frozen_query_sources import FrozenQuerySourceStore
from query_cache import BusyQueryError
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


def get_query_cache(request: Request) -> TTLCache:
    """Use the application cache; isolated router tests receive an app-local fallback."""

    cache = getattr(request.app.state, "query_cache", None)
    if cache is None:
        cache = TTLCache(ttl_seconds=24 * 60 * 60)
        request.app.state.query_cache = cache
    return cache


def _correlation_id() -> str:
    return "cor-" + secrets.token_hex(8)


def _public_error(code: str, message: str, retryable: bool = False) -> dict[str, Any]:
    error = QueryError(
        code=code,  # type: ignore[arg-type]
        message=message,
        correlation_id=_correlation_id(),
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
    cache: TTLCache = Depends(get_query_cache),
) -> DashboardQueryResult:
    """Execute a registered public query without accepting physical SQL metadata."""

    try:
        plan = resolve_plan(request)
        identity = {
            "operation": "public-dashboard-query",
            "request": request.model_dump(mode="json"),
            "result_shape": "dashboard-query-result-v1",
        }

        def produce() -> dict[str, Any]:
            executed = executor(plan, request)
            return executed.model_dump(
                mode="json",
                exclude={"correlation_id", "frozen_source_id"},
            )

        cached_payload = cache.get_or_set(
            "data-center:query",
            produce,
            namespace=request.board_id,
            category="aggregates",
            identity=identity,
            stale_if_busy=True,
        )
        result = DashboardQueryResult.model_validate(
            {**cached_payload, "correlation_id": _correlation_id()}
        )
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
    except BusyQueryError as exc:
        raise HTTPException(
            status_code=503,
            detail=_public_error("busy", "当前查询请求较多，请稍后重试", retryable=True),
        ) from exc
