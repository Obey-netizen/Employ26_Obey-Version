"""数据版本感知的本地查询缓存。"""

from __future__ import annotations

from collections import OrderedDict
from dataclasses import dataclass
import json
import threading
import time
from typing import Any, Callable, Literal


CacheCategory = Literal[
    "capabilities",
    "filter_options",
    "aggregates",
    "details",
    "empty_results",
    "exports",
]
Workload = Literal["interactive", "export", "prewarm"]

_TTL_SECONDS: dict[CacheCategory, int] = {
    "capabilities": 12 * 60 * 60,
    "filter_options": 12 * 60 * 60,
    "aggregates": 24 * 60 * 60,
    "details": 5 * 60,
    "empty_results": 60,
    "exports": 7 * 24 * 60 * 60,
}


class BusyQueryError(RuntimeError):
    """当某类查询已达到并发上限时抛出。"""

    def __init__(
        self,
        cached_value: Any | None = None,
        *,
        has_cached_value: bool = False,
    ) -> None:
        super().__init__("query workload is saturated")
        self.cached_value = cached_value
        self.has_cached_value = has_cached_value


@dataclass
class _CacheEntry:
    value: Any
    stored_at: float
    ttl_seconds: int
    size_bytes: int


@dataclass
class _InflightCall:
    event: threading.Event
    error: BaseException | None = None
    result: Any | None = None
    has_result: bool = False
    waiters: int = 0
    owner_complete: bool = False


def _normalize(value: Any) -> Any:
    if isinstance(value, dict):
        return {key: _normalize(value[key]) for key in sorted(value)}
    if isinstance(value, (list, tuple, set, frozenset)):
        normalized = [_normalize(item) for item in value]
        try:
            return sorted(
                normalized,
                key=lambda item: json.dumps(
                    item, ensure_ascii=False, sort_keys=True, separators=(",", ":")
                ),
            )
        except TypeError:
            return normalized
    return value


def _estimate_size_bytes(value: Any) -> int:
    try:
        payload = json.dumps(
            value,
            ensure_ascii=False,
            sort_keys=True,
            separators=(",", ":"),
            default=str,
        )
    except TypeError:
        payload = repr(value)
    return len(payload.encode("utf-8"))


def _looks_empty(value: Any) -> bool:
    if value is None:
        return True
    if isinstance(value, (list, tuple, set, frozenset, str, bytes)):
        return len(value) == 0
    if isinstance(value, dict):
        if not value:
            return True
        collection_values = [
            item
            for item in value.values()
            if isinstance(item, (list, tuple, set, frozenset, dict))
        ]
        if collection_values and all(_looks_empty(item) for item in collection_values):
            return True
    return False


class QueryCache:
    """单进程本地查询缓存，带数据版本键、单飞与并发护栏。"""

    def __init__(
        self,
        data_version_provider: Callable[[], str],
        query_structure_version: str,
        *,
        clock: Callable[[], float] = time.monotonic,
        max_entries: int = 512,
        max_bytes: int = 128 * 1024 * 1024,
        interactive_limit: int = 4,
        export_limit: int = 1,
        prewarm_limit: int = 1,
    ) -> None:
        self._data_version_provider = data_version_provider
        self._query_structure_version = query_structure_version
        self._clock = clock
        self._max_entries = max_entries
        self._max_bytes = max_bytes
        self._entries: OrderedDict[str, _CacheEntry] = OrderedDict()
        self._entries_bytes = 0
        self._lock = threading.Lock()
        self._inflight: dict[str, _InflightCall] = {}
        self._limits: dict[Workload, threading.BoundedSemaphore] = {
            "interactive": threading.BoundedSemaphore(interactive_limit),
            "export": threading.BoundedSemaphore(export_limit),
            "prewarm": threading.BoundedSemaphore(prewarm_limit),
        }

    def ttl_seconds_for(self, category: CacheCategory) -> int:
        return _TTL_SECONDS[category]

    def build_versioned_key(
        self,
        *,
        namespace: str,
        category: CacheCategory,
        filters: dict[str, Any] | None = None,
        page: int | None = None,
        page_size: int | None = None,
        sort: str | None = None,
        order: str | None = None,
        result_shape: str | None = None,
        chart_selection: list[str] | None = None,
        identity: Any | None = None,
    ) -> str:
        del chart_selection
        payload = {
            "filters": _normalize(filters or {}),
            "page": page,
            "page_size": page_size,
            "sort": sort,
            "order": order,
            "result_shape": result_shape,
            "identity": _normalize(identity),
        }
        canonical = json.dumps(
            payload, ensure_ascii=False, sort_keys=True, separators=(",", ":")
        )
        return (
            f"{namespace}:{category}:"
            f"data={self._data_version_provider()}:"
            f"query={self._query_structure_version}:"
            f"{canonical}"
        )

    def get_or_compute(
        self,
        versioned_key: str,
        producer: Callable[[], Any],
        *,
        workload: Workload = "interactive",
    ) -> Any:
        category = self._category_from_key(versioned_key)
        now = self._clock()
        with self._lock:
            cached = self._entries.get(versioned_key)
            if cached is not None and now - cached.stored_at < cached.ttl_seconds:
                self._entries.move_to_end(versioned_key)
                return cached.value

            has_stale_value = cached is not None
            stale_value = None if cached is None else cached.value
            inflight = self._inflight.get(versioned_key)
            owner = False
            if inflight is None:
                limiter = self._limits[workload]
                if not limiter.acquire(blocking=False):
                    raise BusyQueryError(
                        stale_value,
                        has_cached_value=has_stale_value,
                    )
                inflight = _InflightCall(event=threading.Event())
                self._inflight[versioned_key] = inflight
                owner = True
            else:
                inflight.waiters += 1

        if not owner:
            inflight.event.wait()
            try:
                if inflight.error is not None:
                    raise inflight.error
                if inflight.has_result:
                    return inflight.result
                with self._lock:
                    cached = self._entries.get(versioned_key)
                    if cached is None:
                        raise RuntimeError(
                            "coalesced query finished without cache entry"
                        )
                    self._entries.move_to_end(versioned_key)
                    return cached.value
            finally:
                with self._lock:
                    inflight.waiters -= 1
                    if inflight.owner_complete and inflight.waiters == 0:
                        self._inflight.pop(versioned_key, None)

        limiter = self._limits[workload]
        current = inflight
        try:
            value = producer()
            ttl_seconds = self.ttl_seconds_for(
                "empty_results" if _looks_empty(value) else category
            )
            entry = _CacheEntry(
                value=value,
                stored_at=self._clock(),
                ttl_seconds=ttl_seconds,
                size_bytes=_estimate_size_bytes(value),
            )
            with self._lock:
                current.result = value
                current.has_result = True
                self._store_entry(versioned_key, entry)
            return value
        except BaseException as exc:
            current.error = exc
            raise
        finally:
            with self._lock:
                current.owner_complete = True
                if current.waiters == 0:
                    self._inflight.pop(versioned_key, None)
            current.event.set()
            limiter.release()

    def clear(self) -> None:
        with self._lock:
            self._entries.clear()
            self._entries_bytes = 0

    def _store_entry(self, key: str, entry: _CacheEntry) -> None:
        if entry.size_bytes > self._max_bytes:
            return
        previous = self._entries.pop(key, None)
        if previous is not None:
            self._entries_bytes -= previous.size_bytes
        self._entries[key] = entry
        self._entries_bytes += entry.size_bytes
        self._entries.move_to_end(key)
        while len(self._entries) > self._max_entries:
            _, removed = self._entries.popitem(last=False)
            self._entries_bytes -= removed.size_bytes
        while len(self._entries) > 1 and self._entries_bytes > self._max_bytes:
            _, removed = self._entries.popitem(last=False)
            self._entries_bytes -= removed.size_bytes

    @staticmethod
    def _category_from_key(versioned_key: str) -> CacheCategory:
        parts = versioned_key.split(":", 2)
        if len(parts) < 2 or parts[1] not in _TTL_SECONDS:
            raise ValueError(f"unrecognized cache category in key: {versioned_key}")
        return parts[1]  # type: ignore[return-value]
