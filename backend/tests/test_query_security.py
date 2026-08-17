from __future__ import annotations

import unittest

from fastapi import FastAPI
from fastapi.testclient import TestClient

from routers import data_center, exports
from tests.test_query_registry import make_request


class QuerySecurityTests(unittest.TestCase):
    def setUp(self) -> None:
        self.app = FastAPI()
        self.app.include_router(data_center.router)
        self.app.include_router(exports.router)
        self.calls = 0

        def executor(_plan: object, _request: object) -> object:
            self.calls += 1
            raise AssertionError("untrusted request must not execute")

        self.app.dependency_overrides[data_center.get_executor] = lambda: executor
        self.client = TestClient(self.app)

    def test_rejects_sql_sort_payload_before_execution(self) -> None:
        payload = make_request().model_dump(mode="json")
        payload["sort"] = "value; drop table research"

        response = self.client.post("/api/data-center/query", json=payload)

        self.assertIn(response.status_code, {400, 422})
        self.assertEqual(self.calls, 0)

    def test_unknown_download_tokens_and_path_like_tokens_never_resolve_an_artifact(self) -> None:
        """The public download endpoint may only resolve server-issued opaque tokens."""

        for token in ("dl-not-issued", "..%2F..%2Fsecret", "C:%5CWindows%5Cwin.ini"):
            with self.subTest(token=token):
                response = self.client.get(f"/api/exports/downloads/{token}")
                self.assertEqual(response.status_code, 404)


if __name__ == "__main__":
    unittest.main()
