from __future__ import annotations

import threading
import unittest
from types import SimpleNamespace

from fastapi import FastAPI
from fastapi.testclient import TestClient

from cache import TTLCache
from query_contracts import DashboardQueryResult
from query_execution import _format_rows
from routers import data_center
from tests.test_query_registry import make_request


class _Clock:
    def __init__(self) -> None:
        self.value = 0.0

    def __call__(self) -> float:
        return self.value

    def advance(self, seconds: float) -> None:
        self.value += seconds


class DataCenterRouterTests(unittest.TestCase):
    def setUp(self) -> None:
        self.app = FastAPI()
        self.data_version = {"id": "dv-router-test-v1"}
        self.clock = _Clock()
        self.app.state.query_cache = TTLCache(
            ttl_seconds=3600,
            data_version_provider=lambda: self.data_version["id"],
            query_structure_version="query-router-test-v1",
            clock=self.clock,
            interactive_limit=1,
        )
        self.app.include_router(data_center.router)
        self.client = TestClient(self.app)

        self.executor_calls = 0

        def fake_executor(_plan: object, _request: object) -> DashboardQueryResult:
            self.executor_calls += 1
            return DashboardQueryResult(
                rows=[{"label": "深圳市", "value": 12}],
                period=None,
                filters=[],
                page=1,
                page_size=50,
                total=1,
                data_updated_at=None,
                chart_data=[{"label": "深圳市", "value": 12}],
                table_data=[{"label": "深圳市", "value": 12}],
                correlation_id="cor-data-center-test",
            )

        self.app.dependency_overrides[data_center.get_executor] = lambda: fake_executor

    def test_identical_queries_share_one_producer_but_keep_request_correlation_ids(self) -> None:
        payload = make_request().model_dump(mode="json")

        first = self.client.post("/api/data-center/query", json=payload)
        second = self.client.post("/api/data-center/query", json=payload)

        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(self.executor_calls, 1)
        self.assertNotEqual(first.json()["correlation_id"], second.json()["correlation_id"])
        first_result = {k: v for k, v in first.json().items() if k not in {"correlation_id", "frozen_source_id"}}
        second_result = {k: v for k, v in second.json().items() if k not in {"correlation_id", "frozen_source_id"}}
        self.assertEqual(first_result, second_result)

    def test_published_data_version_change_forces_a_query_cache_miss(self) -> None:
        payload = make_request().model_dump(mode="json")

        self.client.post("/api/data-center/query", json=payload)
        self.client.post("/api/data-center/query", json=payload)
        self.data_version["id"] = "dv-router-test-v2"
        response = self.client.post("/api/data-center/query", json=payload)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.executor_calls, 2)

    def test_pagination_dimensions_are_part_of_public_query_identity(self) -> None:
        first_page = make_request().model_dump(mode="json")
        second_page = {**first_page, "page": 2}
        smaller_page = {**first_page, "page_size": 25}

        responses = [
            self.client.post("/api/data-center/query", json=payload)
            for payload in (first_page, second_page, smaller_page)
        ]

        self.assertEqual(
            [response.status_code for response in responses],
            [200, 200, 200],
        )
        self.assertEqual(self.executor_calls, 3)

    def test_saturated_query_returns_expired_cached_result_without_internal_metadata(self) -> None:
        payload = make_request().model_dump(mode="json")
        first = self.client.post("/api/data-center/query", json=payload)
        self.assertEqual(first.status_code, 200)
        self.clock.advance(24 * 60 * 60 + 1)

        started = threading.Event()
        release = threading.Event()
        errors: list[BaseException] = []

        def occupy_slot() -> None:
            try:
                self.app.state.query_cache.get_or_set(
                    "test:occupy",
                    lambda: self._wait_and_return(started, release, {"value": 1}),
                    namespace="jobs",
                    category="aggregates",
                    identity={"test": "occupy"},
                )
            except BaseException as exc:  # pragma: no cover - asserted below
                errors.append(exc)

        thread = threading.Thread(target=occupy_slot)
        thread.start()
        self.assertTrue(started.wait(timeout=1))
        try:
            response = self.client.post("/api/data-center/query", json=payload)
        finally:
            release.set()
            thread.join(timeout=1)

        self.assertEqual(errors, [])
        self.assertFalse(thread.is_alive())
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.executor_calls, 1)
        response_text = response.text.lower()
        for internal_name in ("cache_key", "cached_value", "fingerprint", "internal_version"):
            self.assertNotIn(internal_name, response_text)

    def test_saturated_query_without_stale_result_returns_safe_503(self) -> None:
        started = threading.Event()
        release = threading.Event()

        thread = threading.Thread(
            target=lambda: self.app.state.query_cache.get_or_set(
                "test:occupy",
                lambda: self._wait_and_return(started, release, {"value": 1}),
                namespace="jobs",
                category="aggregates",
                identity={"test": "occupy"},
            )
        )
        thread.start()
        self.assertTrue(started.wait(timeout=1))
        try:
            response = self.client.post(
                "/api/data-center/query",
                json=make_request().model_dump(mode="json"),
            )
        finally:
            release.set()
            thread.join(timeout=1)

        self.assertEqual(response.status_code, 503)
        detail = response.json()["detail"]
        self.assertEqual(set(detail), {"code", "message", "correlation_id", "retryable"})
        self.assertEqual(detail["code"], "busy")
        self.assertTrue(detail["retryable"])
        self.assertRegex(detail["correlation_id"], r"^cor-")
        self.assertNotIn("cache", response.text.lower())
        self.assertEqual(self.executor_calls, 0)

    @staticmethod
    def _wait_and_return(
        started: threading.Event, release: threading.Event, value: object
    ) -> object:
        started.set()
        release.wait(timeout=1)
        return value

    def test_capabilities_are_public_and_query_uses_registered_plan(self) -> None:
        capabilities = self.client.get("/api/data-center/capabilities/jobs")

        self.assertEqual(capabilities.status_code, 200)
        self.assertEqual(capabilities.json()["board_id"], "jobs")
        self.assertNotIn("source_view", str(capabilities.json()))

        response = self.client.post(
            "/api/data-center/query",
            json=make_request().model_dump(mode="json"),
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["table_data"][0]["label"], "深圳市")
        self.assertNotIn("source_view", str(response.json()))

    def test_successful_query_returns_an_opaque_frozen_source_handle(self) -> None:
        """Removing server-side freezing must make a successful result unusable as an analysis source."""

        response = self.client.post(
            "/api/data-center/query",
            json=make_request().model_dump(mode="json"),
        )

        self.assertEqual(response.status_code, 200)
        source_id = response.json()["frozen_source_id"]
        self.assertRegex(source_id, r"^src-[A-Za-z0-9_-]{16,}$")
        self.assertNotIn("cache", source_id.lower())
        self.assertNotIn("fingerprint", source_id.lower())

    def test_catalog_lists_all_eight_boards_without_inventing_capabilities(self) -> None:
        response = self.client.get("/api/data-center/capabilities")

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(
            {item["board_id"] for item in payload},
            {"jobs", "occupations", "skills", "major", "annotations", "trends", "detail", "dictionary"},
        )
        annotations = next(item for item in payload if item["board_id"] == "annotations")
        self.assertEqual(annotations["capabilities"], [])
        self.assertNotIn("source_view", str(payload))


if __name__ == "__main__":
    unittest.main()


class DataCenterCityNormalizationTests(unittest.TestCase):
    def test_standard_city_top_aggregates_district_labels_to_registered_prefecture_labels(self) -> None:
        """地图行必须使用 21 市目录标签，不能把区县文本当作未登记城市。"""

        plan = SimpleNamespace(
            registry_query="records-by-standard-city-top",
            label_column="city_name",
            value_column="record_count",
            group_column=None,
        )

        rows = _format_rows(
            plan,
            [
                {"city_name": "深圳-南山区", "record_count": 12},
                {"city_name": "深圳", "record_count": 8},
                {"city_name": "广州-天河区", "record_count": 5},
            ],
        )

        self.assertEqual(
            rows,
            [
                {"label": "深圳市", "value": 20},
                {"label": "广州市", "value": 5},
            ],
        )
