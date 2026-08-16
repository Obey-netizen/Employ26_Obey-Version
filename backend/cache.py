"""兼容现有服务接口的本地版本化查询缓存。"""

from __future__ import annotations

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

    def get_or_set(self, key: str, producer: Callable[[], Any]) -> Any:
        try:
            return self._query_cache.get_or_compute(
                self._build_versioned_key(key),
                producer,
                workload=self._workload_for(key),
            )
        except BusyQueryError as exc:
            if exc.cached_value is not None:
                return exc.cached_value
            raise

    def clear(self) -> None:
        self._query_cache.clear()

    def _build_versioned_key(self, key: str) -> str:
        namespace = key.split(":", 1)[0]
        return self._query_cache.build_versioned_key(
            namespace=namespace,
            category=self._category_for(key),
            identity={"raw_key": key, "legacy_ttl_seconds": self._legacy_ttl_seconds},
        )

    @staticmethod
    def _workload_for(key: str) -> str:
        return "export" if key.startswith("export:") else "interactive"

    @staticmethod
    def _category_for(key: str) -> str:
        if "filter-options" in key:
            return "filter_options"
        if key.startswith("detail:records"):
            return "details"
        if key.startswith("export:") or "export" in key:
            return "exports"
        if key.startswith("capability:") or key.startswith("research:registry"):
            return "capabilities"
        return "aggregates"
