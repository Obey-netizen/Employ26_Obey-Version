from __future__ import annotations

import threading
import unittest
from unittest.mock import patch

import query_cache as query_cache_module
import service_detail as service_detail_module
from cache import TTLCache
from query_cache import BusyQueryError, QueryCache
from service_detail import DetailService


class _Clock:
    def __init__(self) -> None:
        self.value = 0.0

    def __call__(self) -> float:
        return self.value

    def advance(self, seconds: float) -> None:
        self.value += seconds


class _RecordingCache:
    def __init__(self) -> None:
        self.calls: list[dict[str, object]] = []

    def get_or_set(
        self,
        key: str,
        producer,
        *,
        namespace: str | None = None,
        category: str | None = None,
        workload: str | None = None,
        identity: object | None = None,
        stale_if_busy: bool = False,
    ):
        self.calls.append(
            {
                "key": key,
                "namespace": namespace,
                "category": category,
                "workload": workload,
                "identity": identity,
                "stale_if_busy": stale_if_busy,
            }
        )
        return producer()


class Task4RepairTests(unittest.TestCase):
    def test_export_path_uses_export_workload_and_exports_category(self) -> None:
        cache = _RecordingCache()
        service = DetailService(cache)

        with patch.object(
            service_detail_module.detail_sql,
            "fetch_export_rows",
            return_value=[{"recruitment_record_id": "row-1"}],
        ):
            rows = service.get_export_rows(
                {"industry": "education"},
                keyword="ai",
                sort="publish_date",
                order="desc",
            )

        self.assertEqual(rows, [{"recruitment_record_id": "row-1"}])
        self.assertEqual(len(cache.calls), 1)
        self.assertEqual(cache.calls[0]["workload"], "export")
        self.assertEqual(cache.calls[0]["category"], "exports")
        self.assertEqual(cache.calls[0]["namespace"], "detail")

    def test_workload_scope_marks_prewarm_cache_calls(self) -> None:
        cache = TTLCache(ttl_seconds=3600)
        seen: list[str] = []

        def fake_get_or_compute(versioned_key, producer, *, workload="interactive"):
            del versioned_key
            seen.append(workload)
            return producer()

        cache._query_cache.get_or_compute = fake_get_or_compute

        result = cache.run_with_workload(
            "prewarm",
            lambda: cache.get_or_set("overview:metrics", lambda: {"value": 1}),
        )

        self.assertEqual(result, {"value": 1})
        self.assertEqual(seen, ["prewarm"])

    def test_oversized_entry_is_not_admitted_to_cache(self) -> None:
        clock = _Clock()
        cache = QueryCache(
            data_version_provider=lambda: "dv-2026-08",
            query_structure_version="query-v4",
            clock=clock,
            max_entries=8,
            max_bytes=32,
        )
        key = cache.build_versioned_key(namespace="jobs", category="aggregates")
        calls = {"count": 0}

        def produce() -> dict[str, str]:
            calls["count"] += 1
            return {"payload": "x" * 256}

        first = cache.get_or_compute(key, produce)
        second = cache.get_or_compute(key, produce)

        self.assertEqual(first, second)
        self.assertEqual(calls["count"], 2)

    def test_coalesced_waiters_receive_same_oversized_successful_result_even_when_not_cached(self) -> None:
        clock = _Clock()
        cache = QueryCache(
            data_version_provider=lambda: "dv-2026-08",
            query_structure_version="query-v4",
            clock=clock,
            max_entries=8,
            max_bytes=32,
        )
        key = cache.build_versioned_key(namespace="jobs", category="aggregates")
        ready = threading.Barrier(2)
        release = threading.Event()
        calls = {"count": 0}
        results: list[object] = []

        def produce() -> None:
            calls["count"] += 1
            ready.wait(timeout=1)
            release.wait(timeout=1)
            return None

        def worker() -> None:
            results.append(cache.get_or_compute(key, produce))

        threads = [threading.Thread(target=worker) for _ in range(2)]

        with patch.object(
            query_cache_module,
            "_estimate_size_bytes",
            return_value=cache._max_bytes + 1,
        ):
            for thread in threads:
                thread.start()

            ready.wait(timeout=1)
            release.set()

            for thread in threads:
                thread.join(timeout=1)

        self.assertTrue(all(not thread.is_alive() for thread in threads))
        self.assertEqual(calls["count"], 1)
        self.assertEqual(results, [None, None])

    def test_cleanup_is_finally_safe_when_storage_fails_after_producer_returns(self) -> None:
        clock = _Clock()
        cache = QueryCache(
            data_version_provider=lambda: "dv-2026-08",
            query_structure_version="query-v4",
            clock=clock,
            interactive_limit=1,
        )
        key = cache.build_versioned_key(namespace="jobs", category="aggregates")

        with patch.object(
            query_cache_module,
            "_estimate_size_bytes",
            side_effect=RuntimeError("size failed"),
        ):
            with self.assertRaisesRegex(RuntimeError, "size failed"):
                cache.get_or_compute(key, lambda: {"value": 1})

        observed: dict[str, object] = {}

        def retry() -> None:
            observed["value"] = cache.get_or_compute(key, lambda: {"value": 2})

        thread = threading.Thread(target=retry, daemon=True)
        thread.start()
        thread.join(timeout=0.2)

        self.assertFalse(thread.is_alive())
        self.assertEqual(observed["value"], {"value": 2})

    def test_busy_error_distinguishes_absent_stale_from_cached_none(self) -> None:
        clock = _Clock()
        cache = QueryCache(
            data_version_provider=lambda: "dv-2026-08",
            query_structure_version="query-v4",
            clock=clock,
            interactive_limit=1,
        )
        stale_none_key = cache.build_versioned_key(namespace="detail", category="details")
        empty_key = cache.build_versioned_key(namespace="jobs", category="aggregates")
        hot_key = cache.build_versioned_key(namespace="major", category="aggregates")

        self.assertIsNone(cache.get_or_compute(stale_none_key, lambda: None))
        clock.advance(61)

        started = threading.Event()
        release = threading.Event()

        def occupy() -> None:
            cache.get_or_compute(
                hot_key,
                lambda: self._wait_and_return(started, release, {"value": 1}),
            )

        thread = threading.Thread(target=occupy)
        thread.start()
        started.wait(timeout=1)

        with self.assertRaises(BusyQueryError) as stale_ctx:
            cache.get_or_compute(stale_none_key, lambda: {"value": "fresh"})
        with self.assertRaises(BusyQueryError) as empty_ctx:
            cache.get_or_compute(empty_key, lambda: {"value": "fresh"})

        release.set()
        thread.join(timeout=1)

        self.assertIsNone(stale_ctx.exception.cached_value)
        self.assertTrue(stale_ctx.exception.has_cached_value)
        self.assertFalse(empty_ctx.exception.has_cached_value)

    def test_user_filter_value_cannot_force_export_category_or_workload(self) -> None:
        cache = TTLCache(ttl_seconds=3600)
        seen: dict[str, object] = {}

        def fake_build_versioned_key(*, namespace, category, filters=None, page=None, page_size=None, sort=None, order=None, result_shape=None, chart_selection=None, identity=None):
            del filters, page, page_size, sort, order, result_shape, chart_selection, identity
            seen["namespace"] = namespace
            seen["category"] = category
            return "jobs:aggregates:fake"

        def fake_get_or_compute(versioned_key, producer, *, workload="interactive"):
            seen["versioned_key"] = versioned_key
            seen["workload"] = workload
            return producer()

        cache._query_cache.build_versioned_key = fake_build_versioned_key
        cache._query_cache.get_or_compute = fake_get_or_compute

        value = cache.get_or_set(
            "jobs:dist:industry=export market",
            lambda: {"value": 1},
        )

        self.assertEqual(value, {"value": 1})
        self.assertEqual(seen["namespace"], "jobs")
        self.assertEqual(seen["category"], "aggregates")
        self.assertEqual(seen["workload"], "interactive")

    @staticmethod
    def _wait_and_return(started: threading.Event, release: threading.Event, value):
        started.set()
        release.wait(timeout=1)
        return value


if __name__ == "__main__":
    unittest.main()
