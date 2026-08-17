from __future__ import annotations

import threading
import unittest

from query_cache import BusyQueryError, QueryCache


class _Clock:
    def __init__(self) -> None:
        self.value = 0.0

    def __call__(self) -> float:
        return self.value

    def advance(self, seconds: float) -> None:
        self.value += seconds


class QueryCacheTests(unittest.TestCase):
    def setUp(self) -> None:
        self.clock = _Clock()
        self.cache = QueryCache(
            data_version_provider=lambda: "dv-2026-08",
            query_structure_version="query-v3",
            clock=self.clock,
            interactive_limit=1,
            export_limit=1,
            prewarm_limit=1,
        )

    def test_new_published_data_version_generates_a_distinct_cache_key(self) -> None:
        current = {"id": "dv-2026-08"}
        cache = QueryCache(
            data_version_provider=lambda: current["id"],
            query_structure_version="query-v3",
            clock=self.clock,
        )
        old_key = cache.build_versioned_key(
            namespace="jobs",
            category="aggregates",
            filters={"city": ["440100"]},
        )
        current["id"] = "dv-2026-09"
        new_key = cache.build_versioned_key(
            namespace="jobs",
            category="aggregates",
            filters={"city": ["440100"]},
        )
        self.assertNotEqual(old_key, new_key)

    def test_versioned_key_normalizes_filters_and_ignores_chart_only_display_selection(self) -> None:
        key_a = self.cache.build_versioned_key(
            namespace="jobs",
            category="aggregates",
            filters={"city": ["440300", "440100"], "industry": "it"},
            page=1,
            page_size=50,
            sort="value",
            result_shape="table",
            chart_selection=["bar", "line"],
        )
        key_b = self.cache.build_versioned_key(
            namespace="jobs",
            category="aggregates",
            filters={"industry": "it", "city": ["440100", "440300"]},
            page=1,
            page_size=50,
            sort="value",
            result_shape="table",
            chart_selection=["table"],
        )

        self.assertEqual(key_a, key_b)
        self.assertIn("dv-2026-08", key_a)
        self.assertIn("query-v3", key_a)
        self.assertNotIn("chart_selection", key_a)

    def test_cache_uses_exact_policy_ttls(self) -> None:
        self.assertEqual(self.cache.ttl_seconds_for("capabilities"), 12 * 60 * 60)
        self.assertEqual(self.cache.ttl_seconds_for("filter_options"), 12 * 60 * 60)
        self.assertEqual(self.cache.ttl_seconds_for("aggregates"), 24 * 60 * 60)
        self.assertEqual(self.cache.ttl_seconds_for("details"), 5 * 60)
        self.assertEqual(self.cache.ttl_seconds_for("empty_results"), 60)
        self.assertEqual(self.cache.ttl_seconds_for("exports"), 7 * 24 * 60 * 60)

    def test_empty_results_expire_after_one_minute_even_for_longer_categories(self) -> None:
        key = self.cache.build_versioned_key(
            namespace="jobs",
            category="aggregates",
            filters={"city": "440300"},
        )
        calls = {"count": 0}

        def produce() -> list[object]:
            calls["count"] += 1
            if calls["count"] == 1:
                return []
            return [{"label": "深圳市", "value": 12}]

        self.assertEqual(self.cache.get_or_compute(key, produce), [])
        self.clock.advance(59)
        self.assertEqual(self.cache.get_or_compute(key, produce), [])
        self.clock.advance(2)
        self.assertEqual(
            self.cache.get_or_compute(key, produce),
            [{"label": "深圳市", "value": 12}],
        )
        self.assertEqual(calls["count"], 2)

    def test_same_key_concurrent_miss_is_coalesced(self) -> None:
        key = self.cache.build_versioned_key(namespace="jobs", category="aggregates")
        ready = threading.Barrier(2)
        release = threading.Event()
        calls = {"count": 0}
        results: list[object] = []

        def produce() -> dict[str, int]:
            calls["count"] += 1
            ready.wait(timeout=1)
            release.wait(timeout=1)
            return {"value": 42}

        def worker() -> None:
            results.append(self.cache.get_or_compute(key, produce))

        threads = [threading.Thread(target=worker) for _ in range(2)]
        for thread in threads:
            thread.start()

        ready.wait(timeout=1)
        release.set()

        for thread in threads:
            thread.join(timeout=1)

        self.assertEqual(calls["count"], 1)
        self.assertEqual(results, [{"value": 42}, {"value": 42}])

    def test_interactive_saturation_returns_busy_and_preserves_last_value(self) -> None:
        stale_key = self.cache.build_versioned_key(
            namespace="detail",
            category="details",
            filters={"city": "440300"},
            page=1,
            page_size=50,
        )
        hot_key = self.cache.build_versioned_key(
            namespace="jobs",
            category="aggregates",
            filters={"city": "440300"},
        )

        self.assertEqual(
            self.cache.get_or_compute(stale_key, lambda: {"rows": ["stale"]}),
            {"rows": ["stale"]},
        )
        self.clock.advance(301)

        started = threading.Event()
        release = threading.Event()

        def occupy_slot() -> None:
            def slow() -> dict[str, int]:
                started.set()
                release.wait(timeout=1)
                return {"value": 1}

            self.cache.get_or_compute(hot_key, slow)

        thread = threading.Thread(target=occupy_slot)
        thread.start()
        started.wait(timeout=1)

        with self.assertRaises(BusyQueryError) as ctx:
            self.cache.get_or_compute(stale_key, lambda: {"rows": ["fresh"]})

        release.set()
        thread.join(timeout=1)

        self.assertEqual(ctx.exception.cached_value, {"rows": ["stale"]})

    def test_export_workload_limit_is_separate_from_interactive_limit(self) -> None:
        interactive_key = self.cache.build_versioned_key(
            namespace="jobs",
            category="aggregates",
            filters={"city": "440300"},
        )
        export_key = self.cache.build_versioned_key(
            namespace="detail",
            category="exports",
            filters={"city": "440300"},
            result_shape="export",
        )
        started = threading.Event()
        release = threading.Event()

        def occupy_interactive() -> None:
            def slow() -> dict[str, int]:
                started.set()
                release.wait(timeout=1)
                return {"value": 1}

            self.cache.get_or_compute(interactive_key, slow, workload="interactive")

        thread = threading.Thread(target=occupy_interactive)
        thread.start()
        started.wait(timeout=1)

        result = self.cache.get_or_compute(
            export_key,
            lambda: [{"id": "row-1"}],
            workload="export",
        )

        release.set()
        thread.join(timeout=1)

        self.assertEqual(result, [{"id": "row-1"}])

    def test_lru_capacity_evicts_the_least_recently_used_entry(self) -> None:
        cache = QueryCache(
            data_version_provider=lambda: "dv-2026-08",
            query_structure_version="query-v3",
            clock=self.clock,
            max_entries=2,
        )
        keys = {
            name: cache.build_versioned_key(
                namespace="jobs", category="aggregates", identity={"name": name}
            )
            for name in ("a", "b", "c")
        }
        calls = {"a": 0, "b": 0, "c": 0}

        def get(name: str) -> str:
            def produce() -> str:
                calls[name] += 1
                return name

            return cache.get_or_compute(keys[name], produce)

        self.assertEqual(get("a"), "a")
        self.assertEqual(get("b"), "b")
        self.assertEqual(get("a"), "a")
        self.assertEqual(get("c"), "c")
        self.assertEqual(get("b"), "b")
        self.assertEqual(calls, {"a": 1, "b": 2, "c": 1})

    def test_producer_errors_are_not_cached(self) -> None:
        key = self.cache.build_versioned_key(
            namespace="jobs", category="aggregates", identity={"case": "retry"}
        )
        calls = {"count": 0}

        def produce() -> dict[str, int]:
            calls["count"] += 1
            if calls["count"] == 1:
                raise RuntimeError("temporary failure")
            return {"value": 7}

        with self.assertRaisesRegex(RuntimeError, "temporary failure"):
            self.cache.get_or_compute(key, produce)
        self.assertEqual(self.cache.get_or_compute(key, produce), {"value": 7})
        self.assertEqual(self.cache.get_or_compute(key, produce), {"value": 7})
        self.assertEqual(calls["count"], 2)


if __name__ == "__main__":
    unittest.main()
