from __future__ import annotations

import unittest

from research_registry import (
    METRICS,
    QUERY_SPECS,
    VARIABLES,
    UnsupportedResearchQuery,
    resolve_query,
)


class ResearchRegistryTests(unittest.TestCase):
    def test_registry_has_stable_metrics_variables_and_real_mv_sources(self) -> None:
        self.assertEqual(len(METRICS), 4)
        self.assertEqual(len(VARIABLES), 8)
        self.assertGreaterEqual(len(QUERY_SPECS), 10)
        for spec in QUERY_SPECS:
            self.assertTrue(spec.source_view.startswith("public.mv_dash_"))
            self.assertNotIn(";", spec.source_view)
            self.assertGreaterEqual(len(spec.source_columns), 2)

    def test_resolves_supported_single_and_two_dimensional_queries(self) -> None:
        self.assertEqual(
            resolve_query("recruitment_record_count", "work_city").source_view,
            "public.mv_dash_city_top",
        )
        self.assertEqual(
            resolve_query("skill_tagged_record_count", "hard_skill_category", "occupation_major").source_view,
            "public.mv_dash_hard_by_major",
        )
        month_major = resolve_query(
            "major_match_association_count", "publish_month", "major_name"
        )
        self.assertEqual(month_major.source_view, "public.mv_dash_trend_major_monthly")
        self.assertEqual(month_major.sample_strategy, "unavailable")

    def test_real_view_semantics_use_associations_and_skill_categories(self) -> None:
        self.assertEqual(METRICS["major_match_association_count"].unit, "条次")
        self.assertFalse(METRICS["major_match_association_count"].additive)
        self.assertIn("hard_skill_category", VARIABLES)
        self.assertNotIn("occupation-by-month", {spec.id for spec in QUERY_SPECS})
        with self.assertRaises(UnsupportedResearchQuery):
            resolve_query(
                "matched_recruitment_record_count", "publish_month", "occupation_major"
            )

    def test_legacy_metric_alias_is_supported_only_for_compatible_query(self) -> None:
        self.assertEqual(
            resolve_query("原始招聘信息记录数", "source_platform").metric,
            "recruitment_record_count",
        )
        with self.assertRaises(UnsupportedResearchQuery):
            resolve_query("原始招聘信息记录数", "hard_skill")
        self.assertEqual(
            resolve_query("major_matched_record_count", "major_name").metric,
            "major_match_association_count",
        )

    def test_rejects_unknown_or_unregistered_combinations(self) -> None:
        with self.assertRaises(UnsupportedResearchQuery):
            resolve_query("recruitment_record_count", "work_city; DROP TABLE x")
        with self.assertRaises(UnsupportedResearchQuery):
            resolve_query("recruitment_record_count", "publish_month", "work_city")


if __name__ == "__main__":
    unittest.main()
