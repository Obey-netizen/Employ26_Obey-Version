"""兼容现有服务接口的本地版本化查询缓存。"""

from __future__ import annotations

import threading
import time
from typing import Any, Callable

from query_cache import BusyQueryError, QueryCache

class TTLCache:
    """兼容旧 get_or_set 接口，底层委托给 QueryCache。"""

    def __init__(
        self,
        ttl_seconds: int,
        clock: Callable[[], float] = time.monotonic,
        *,
        data_version_provider: Callable[[], str] | None = None,
        query_structure_version: str = "legacy-v1",
        max_entries: int = 512,
        max_bytes: int = 128 * 1024 * 1024,
        interactive_limit: int = 4,
        export_limit: int = 1,
        prewarm_limit: int = 1,
    ) -> None:
        self._legacy_ttl_seconds = ttl_seconds
        self._workload_scope = threading.local()
        self._query_cache = QueryCache(
            data_version_provider=data_version_provider or (lambda: "bootstrap-local"),
            query_structure_version=query_structure_version,
            clock=clock,
            max_entries=max_entries,
            max_bytes=max_bytes,
            interactive_limit=interactive_limit,
            export_limit=export_limit,
            prewarm_limit=prewarm_limit,
        )

    def get_or_set(
        self,
        key: str,
        producer: Callable[[], Any],
        *,
        namespace: str | None = None,
        category: str | None = None,
        workload: str | None = None,
        identity: Any | None = None,
        stale_if_busy: bool = False,
    ) -> Any:
        namespace = namespace or self._namespace_for(key)
        category = category or self._category_for(key)
        effective_workload = workload or self._current_workload()
        try:
            return self._query_cache.get_or_compute(
                self._build_versioned_key(
                    key,
                    namespace=namespace,
                    category=category,
                    identity=identity,
                ),
                producer,
                workload=effective_workload,
            )
        except BusyQueryError as exc:
            if stale_if_busy and exc.has_cached_value:
                return exc.cached_value
            raise

    def clear(self) -> None:
        self._query_cache.clear()

    def run_with_workload(self, workload: str, action: Callable[[], Any]) -> Any:
        previous = getattr(self._workload_scope, "value", "interactive")
        self._workload_scope.value = workload
        try:
            return action()
        finally:
            self._workload_scope.value = previous

    def _build_versioned_key(
        self,
        key: str,
        *,
        namespace: str,
        category: str,
        identity: Any | None = None,
    ) -> str:
        payload = (
            {"raw_key": key, "legacy_ttl_seconds": self._legacy_ttl_seconds}
            if identity is None
            else identity
        )
        return self._query_cache.build_versioned_key(
            namespace=namespace,
            category=category,
            identity=payload,
        )

    def _current_workload(self) -> str:
        return getattr(self._workload_scope, "value", "interactive")

    @staticmethod
    def _category_for(key: str) -> str:
        if key == "jobs:filter-options" or key == "detail:filter-options":
            return "filter_options"
        if key.startswith("detail:records"):
            return "details"
        if key.startswith("export:"):
            return "exports"
        if key.startswith("capability:") or key == "research:registry":
            return "capabilities"
        return "aggregates"

    @staticmethod
    def _namespace_for(key: str) -> str:
        return key.split(":", 1)[0]
