"""Tests for the public data-center dashboard query contract."""

from __future__ import annotations

import unittest

from pydantic import ValidationError

from query_contracts import DashboardQueryRequest, DashboardQueryResult


class DashboardQueryContractTests(unittest.TestCase):
    def test_public_request_rejects_sql_and_unregistered_sort(self) -> None:
        """Changing sort validation to accept arbitrary input must fail this test."""
        with self.assertRaises(ValidationError):
            DashboardQueryRequest(
                board_id="jobs",
                metric_id="record_count",
                sort="value; drop table x",
            )

    def test_public_request_rejects_internal_query_fields(self) -> None:
        """Allowing SQL or source metadata through the browser contract must fail."""
        with self.assertRaises(ValidationError):
            DashboardQueryRequest(
                board_id="jobs",
                metric_id="record_count",
                sql="select * from public.mv_dash_jobs",
            )

    def test_result_contains_only_public_query_output(self) -> None:
        """Removing applied output or adding internal provenance must fail this test."""
        result = DashboardQueryResult(
            rows=[{"label": "深圳市", "value": 1}],
            period={"kind": "month", "start": "2026-07-01", "end": "2026-07-31"},
            filters=[{"field": "city", "label": "城市", "values": ["深圳市"]}],
            page=1,
            page_size=50,
            total=1,
            data_updated_at="2026-08-15T10:30:00Z",
            correlation_id="cor-query-001",
        )

        payload = result.model_dump(mode="json")

        self.assertEqual(payload["rows"][0], {"label": "深圳市", "value": 1})
        self.assertEqual(payload["period"]["kind"], "month")
        self.assertEqual(payload["filters"][0]["values"], ["深圳市"])
        self.assertNotIn("sql", payload)
        self.assertNotIn("source_view", payload)
        self.assertNotIn("cache_key", payload)
        self.assertNotIn("data_fingerprint", payload)
        self.assertNotIn("internal_version", payload)

    def test_result_rejects_internal_metadata_from_every_public_data_collection(self) -> None:
        """Removing metadata validation must fail before every browser-visible data path."""
        internal_fields = {
            "source_view": "public.mv_dash_jobs",
            "cache_key": "query:jobs:2026-07",
            "data_fingerprint": "sha256:secret",
            "internal_version": "adapter-42",
        }

        for collection in ("rows", "chart_data", "table_data"):
            for field, value in internal_fields.items():
                with self.subTest(collection=collection, field=field):
                    payload = {
                        "rows": [],
                        "chart_data": [],
                        "table_data": [],
                        "period": {"kind": "month", "start": "2026-07-01", "end": "2026-07-31"},
                        "page": 1,
                        "page_size": 50,
                        "total": 1,
                        "data_updated_at": "2026-08-15T10:30:00Z",
                        "correlation_id": "cor-query-001",
                    }
                    payload[collection] = [{"label": "深圳市", "value": 1, field: value}]

                    with self.assertRaises(ValidationError):
                        DashboardQueryResult(**payload)


if __name__ == "__main__":
    unittest.main()
