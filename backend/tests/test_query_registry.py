from __future__ import annotations

import json
import unittest

from query_contracts import DashboardQueryRequest
from query_registry import UnsupportedCapability, public_capability_payload, resolve_plan


def make_request(
    *,
    board_id: str = "jobs",
    metric_id: str = "recruitment_record_count",
    group_by: str | None = "work_city",
    sort: str = "value",
    filters: dict[str, list[str]] | None = None,
) -> DashboardQueryRequest:
    return DashboardQueryRequest(
        board_id=board_id,
        metric_id=metric_id,
        group_by=group_by,
        sort=sort,
        page=1,
        page_size=50,
        chart_selection=["table"],
        filters=[
            {"field": field, "label": field, "values": values}
            for field, values in (filters or {}).items()
        ],
    )


class QueryRegistryTests(unittest.TestCase):
    def test_unverified_fields_fail_before_sql_and_public_payload_hides_sources(self) -> None:
        with self.assertRaises(UnsupportedCapability):
            resolve_plan(make_request(board_id="jobs", filters={"company_name": ["A"]}))

        payload = json.dumps(public_capability_payload("jobs"), ensure_ascii=False)

        self.assertIn("city", payload)
        self.assertNotIn("company_name", payload)
        self.assertNotIn("source_view", payload)


if __name__ == "__main__":
    unittest.main()
