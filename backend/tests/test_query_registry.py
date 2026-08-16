from __future__ import annotations

from dataclasses import FrozenInstanceError
import json
import unittest

from query_contracts import DashboardQueryRequest
from query_registry import UnsupportedCapability, public_capability_payload, resolve_plan


def make_request(
    *,
    board_id: str = "jobs",
    metric_id: str = "jobs_records_by_standard_city_top",
    group_by: str | None = None,
    sort: str = "value",
    filters: dict[str, list[str]] | None = None,
    period: dict[str, str] | None = None,
    chart_selection: list[str] | None = None,
) -> DashboardQueryRequest:
    return DashboardQueryRequest(
        board_id=board_id,
        metric_id=metric_id,
        period=period,
        group_by=group_by,
        sort=sort,
        page=1,
        page_size=50,
        chart_selection=chart_selection or ["table"],
        filters=[
            {"field": field, "label": field, "values": values}
            for field, values in (filters or {}).items()
        ],
    )


class QueryRegistryTests(unittest.TestCase):
    def test_public_payload_uses_exact_audited_combinations_without_internal_sources(self) -> None:
        expected = {
            "jobs": {
                "jobs_records_by_month",
                "jobs_records_by_platform",
                "jobs_records_by_standard_city_top",
            },
            "occupations": {
                "occupations_matched_records_by_occupation",
                "occupations_occupation_by_platform",
            },
            "skills": {
                "skills_records_by_hard_skill_top",
                "skills_records_by_soft_dimension",
                "skills_hard_skill_category_by_occupation",
                "skills_hard_skill_category_by_standard_city",
            },
            "major": {
                "major_associations_by_major_name_top",
                "major_associations_by_month",
            },
            "trends": {"trends_records_by_month"},
            "annotations": set(),
            "detail": set(),
            "dictionary": set(),
        }

        for board_id, capability_ids in expected.items():
            with self.subTest(board_id=board_id):
                payload = public_capability_payload(board_id)
                rendered = json.dumps(payload, ensure_ascii=False)
                self.assertEqual(
                    {item["metric_id"] for item in payload["capabilities"]},
                    capability_ids,
                )
                self.assertNotIn("source_view", rendered)
                self.assertNotIn("sorts", payload)
                self.assertNotIn("filters", payload)

    def test_unverified_fields_periods_and_unsupported_visuals_fail_at_registry_boundary(self) -> None:
        with self.assertRaises(UnsupportedCapability):
            resolve_plan(make_request(board_id="jobs", filters={"company_name": ["A"]}))
        with self.assertRaises(UnsupportedCapability):
            resolve_plan(
                make_request(
                    board_id="jobs",
                    period={"kind": "month", "start": "2026-07-01", "end": "2026-07-31"},
                )
            )
        with self.assertRaises(UnsupportedCapability):
            resolve_plan(make_request(board_id="jobs", chart_selection=["map"]))

    def test_query_plan_is_frozen_and_mapping_members_cannot_be_mutated(self) -> None:
        plan = resolve_plan(make_request())

        with self.assertRaises(FrozenInstanceError):
            plan.metric_id = "records-by-month"  # type: ignore[misc]
        with self.assertRaises(TypeError):
            plan.sort_sql["default"] = "value DESC"
        with self.assertRaises(TypeError):
            plan.filter_bindings["city"] = "x"  # type: ignore[index]

    def test_every_published_grouped_capability_exposes_stable_ids_and_round_trips(self) -> None:
        boards = (
            "jobs",
            "occupations",
            "skills",
            "major",
            "annotations",
            "trends",
            "detail",
            "dictionary",
        )

        for board_id in boards:
            payload = public_capability_payload(board_id)
            for capability in payload["capabilities"]:
                with self.subTest(board_id=board_id, metric_id=capability["metric_id"]):
                    self.assertIn("observation_id", capability)
                    self.assertIn("observation_label", capability)
                    self.assertIn("group_by_id", capability)
                    self.assertIn("group_by_label", capability)
                    request = make_request(
                        board_id=board_id,
                        metric_id=capability["metric_id"],
                        group_by=capability["group_by_id"],
                        sort=capability["supported_sorts"][0],
                        chart_selection=capability["supported_charts"],
                    )
                    plan = resolve_plan(request)
                    self.assertEqual(plan.metric_id, capability["metric_id"])
                    self.assertEqual(plan.observation, capability["observation_id"])
                    self.assertEqual(plan.group_by or None, capability["group_by_id"])


if __name__ == "__main__":
    unittest.main()
