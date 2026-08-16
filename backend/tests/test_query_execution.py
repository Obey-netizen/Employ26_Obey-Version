from __future__ import annotations

import unittest

import query_execution
from query_registry import resolve_plan

from tests.test_query_registry import make_request


class _FakeDB:
    def __init__(self) -> None:
        self.last_sql = ""
        self.last_params: dict[str, object] = {}

    def fetch_rows(self, sql: str, params: dict[str, object] | None = None, **_: object) -> list[dict[str, object]]:
        self.last_sql = sql
        self.last_params = params or {}
        return [{"label": "深圳市", "value": 12}]


class QueryExecutionTests(unittest.TestCase):
    def setUp(self) -> None:
        self.plan = resolve_plan(make_request(group_by="work_city"))
        self.fake_db = _FakeDB()
        self._original_fetch_rows = query_execution.fetch_rows
        query_execution.fetch_rows = self.fake_db.fetch_rows

    def tearDown(self) -> None:
        query_execution.fetch_rows = self._original_fetch_rows

    def test_filter_values_are_bound_not_interpolated(self) -> None:
        result = query_execution.execute_dashboard_query(
            self.plan,
            make_request(filters={"city": ["440300' OR 1=1--"]}),
        )

        self.assertIn("cities", self.fake_db.last_params)
        self.assertNotIn("440300", self.fake_db.last_sql)
        self.assertEqual(result.rows[0]["label"], "深圳市")
        self.assertTrue(result.correlation_id.startswith("cor-"))


if __name__ == "__main__":
    unittest.main()
