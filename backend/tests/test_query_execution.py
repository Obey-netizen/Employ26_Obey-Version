from __future__ import annotations

import unittest

import query_execution
from query_registry import resolve_plan

from tests.test_query_registry import make_request


class _FakeDB:
    def __init__(self) -> None:
        self.calls: list[tuple[str, dict[str, object]]] = []

    def fetch_rows(self, sql: str, params: dict[str, object] | None = None, **_: object) -> list[dict[str, object]]:
        current_params = params or {}
        self.calls.append((sql, current_params))
        if "COUNT(*) AS total" in sql:
            return [{"total": 9}]
        return [{"label": "深圳市", "value": 12}, {"label": "广州市", "value": 10}]


class QueryExecutionTests(unittest.TestCase):
    def setUp(self) -> None:
        self.plan = resolve_plan(make_request())
        self.fake_db = _FakeDB()
        self._original_fetch_rows = query_execution.fetch_rows
        query_execution.fetch_rows = self.fake_db.fetch_rows

    def tearDown(self) -> None:
        query_execution.fetch_rows = self._original_fetch_rows

    def test_plan_request_identity_mismatch_fails_before_sql(self) -> None:
        with self.assertRaises(query_execution.UnsupportedCapability):
            query_execution.execute_dashboard_query(
                self.plan,
                make_request(metric_id="jobs_records_by_platform", board_id="jobs"),
            )

        self.assertEqual(self.fake_db.calls, [])

    def test_periods_and_filters_are_rejected_before_sql(self) -> None:
        with self.assertRaises(query_execution.UnsupportedCapability):
            query_execution.execute_dashboard_query(
                self.plan,
                make_request(
                    period={"kind": "month", "start": "2026-07-01", "end": "2026-07-31"},
                ),
            )
        with self.assertRaises(query_execution.UnsupportedCapability):
            query_execution.execute_dashboard_query(
                self.plan,
                make_request(filters={"city": ["440300"]}),
            )

        self.assertEqual(self.fake_db.calls, [])

    def test_total_uses_count_query_and_public_result_does_not_invent_scope_metadata(self) -> None:
        result = query_execution.execute_dashboard_query(self.plan, make_request())

        self.assertEqual(len(self.fake_db.calls), 2)
        self.assertIn("COUNT(*) AS total", self.fake_db.calls[1][0])
        self.assertEqual(self.fake_db.calls[0][1]["limit"], 50)
        self.assertEqual(self.fake_db.calls[0][1]["offset"], 0)
        self.assertEqual(result.total, 9)
        self.assertIsNone(result.period)
        self.assertIsNone(result.data_updated_at)
        self.assertEqual(result.rows[0]["label"], "深圳市")
        self.assertTrue(result.correlation_id.startswith("cor-"))


if __name__ == "__main__":
    unittest.main()
