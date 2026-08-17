from __future__ import annotations

import unittest
from types import SimpleNamespace

from fastapi import FastAPI
from fastapi.testclient import TestClient

from query_contracts import DashboardQueryResult
from query_execution import _format_rows
from routers import data_center
from tests.test_query_registry import make_request


class DataCenterRouterTests(unittest.TestCase):
    def setUp(self) -> None:
        self.app = FastAPI()
        self.app.include_router(data_center.router)
        self.client = TestClient(self.app)

        def fake_executor(_plan: object, _request: object) -> DashboardQueryResult:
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
