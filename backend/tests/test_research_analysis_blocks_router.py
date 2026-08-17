from __future__ import annotations

import unittest

from fastapi import FastAPI
from fastapi.testclient import TestClient

from frozen_query_sources import FrozenQuerySourceStore
from query_contracts import DashboardQueryResult
from routers import data_center, research
from tests.test_query_registry import make_request


class ResearchAnalysisBlocksRouterTests(unittest.TestCase):
    def setUp(self) -> None:
        self.app = FastAPI()
        self.app.state.frozen_query_sources = FrozenQuerySourceStore()
        self.app.include_router(data_center.router)
        self.app.include_router(research.router)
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
                correlation_id="cor-analysis-block-test",
            )

        self.app.dependency_overrides[data_center.get_executor] = lambda: fake_executor

    def test_creates_a_research_block_only_from_a_server_frozen_source(self) -> None:
        """Accepting browser table rows here would allow a forged analysis/export source."""

        query_response = self.client.post(
            "/api/data-center/query",
            json=make_request().model_dump(mode="json"),
        )
        source_id = query_response.json()["frozen_source_id"]

        response = self.client.post(
            "/api/research/research-123/blocks",
            json={"source_id": source_id, "title": "广东城市招聘量"},
        )

        self.assertEqual(response.status_code, 201)
        payload = response.json()
        self.assertEqual(payload["title"], "广东城市招聘量")
        self.assertEqual(payload["tableReference"]["rows"], [{"label": "深圳市", "value": 12}])
        self.assertEqual(payload["queryReference"]["correlationId"], "cor-analysis-block-test")
        self.assertNotIn("source_id", payload)

        listed = self.client.get("/api/research/research-123/blocks")
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(listed.json()["items"], [payload])

        export = self.client.get(f"/api/research/research-123/blocks/{payload['id']}/export.csv")
        self.assertEqual(export.status_code, 200)
        self.assertEqual(export.headers["content-type"], "text/csv; charset=utf-8")
        self.assertIn("attachment", export.headers["content-disposition"])
        self.assertTrue(export.content.startswith(b"\xef\xbb\xbf"))
        self.assertIn("label,value", export.content.decode("utf-8"))
        self.assertIn("深圳市,12", export.content.decode("utf-8"))

        revised = self.client.patch(
            f"/api/research/research-123/blocks/{payload['id']}",
            json={"title": "已复核的广东城市招聘量", "revision": 1},
        )
        self.assertEqual(revised.status_code, 200)
        self.assertEqual(revised.json()["title"], "已复核的广东城市招聘量")
        self.assertEqual(revised.json()["revision"], 2)

        stale = self.client.patch(
            f"/api/research/research-123/blocks/{payload['id']}",
            json={"user_note": "不能覆盖新版", "revision": 1},
        )
        self.assertEqual(stale.status_code, 409)
        self.assertEqual(stale.json()["current"]["revision"], 2)

        removed = self.client.delete(f"/api/research/research-123/blocks/{payload['id']}")
        self.assertEqual(removed.status_code, 200)
        self.assertEqual(removed.json()["items"], [])

    def test_rejects_a_source_handle_that_was_not_created_by_a_query(self) -> None:
        response = self.client.post(
            "/api/research/research-123/blocks",
            json={"source_id": "src-aaaaaaaaaaaaaaaa"},
        )

        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json()["detail"], "冻结查询来源不存在或已过期")


if __name__ == "__main__":
    unittest.main()
