from __future__ import annotations

import unittest

from fastapi import FastAPI
from fastapi.testclient import TestClient

from routers import data_center
from tests.test_query_registry import make_request


class QuerySecurityTests(unittest.TestCase):
    def setUp(self) -> None:
        self.app = FastAPI()
        self.app.include_router(data_center.router)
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


if __name__ == "__main__":
    unittest.main()
