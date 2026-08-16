from __future__ import annotations

import unittest

from fastapi import FastAPI
from fastapi.testclient import TestClient

from query_contracts import DashboardQueryResult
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
