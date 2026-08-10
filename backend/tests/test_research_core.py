from __future__ import annotations

import unittest

from research_core import shape_research_result
from research_registry import resolve_query


class ResearchCoreTests(unittest.TestCase):
    def test_city_rows_merge_to_standard_city_and_keep_unmapped_in_quality(self) -> None:
        spec = resolve_query("recruitment_record_count", "work_city")
        rows = [
            {"label": "深圳-南山区", "value": 10},
            {"label": "深圳市宝安区", "value": 15},
            {"label": "南山区", "value": 3},
        ]
        context = {"quality_layers": ["verified", "high-confidence"]}
        result = shape_research_result(spec, rows, 100, context)

        by_label = {point["label"]: point for point in result["points"]}
        self.assertEqual(by_label["深圳市"]["value"], 25)
        self.assertEqual(by_label["深圳市"]["city_code"], "440300")
        self.assertEqual(by_label["未映射原始城市文本"]["value"], 3)
        self.assertEqual(result["quality"]["city_mapping"]["source_rows_mapped"], 2)
        self.assertEqual(result["quality"]["city_mapping"]["source_rows_unmapped"], 1)
        self.assertEqual(result["quality"]["residual_or_not_returned"], 72)

    def test_evidence_id_is_stable_for_same_registered_query_and_context(self) -> None:
        spec = resolve_query("recruitment_record_count", "source_platform")
        rows = [{"label": "51job", "value": 12}]
        context = {"platforms": [], "quality_layers": []}
        first = shape_research_result(spec, rows, 20, context)
        second = shape_research_result(spec, rows, 20, context)
        self.assertEqual(first["evidence"]["id"], second["evidence"]["id"])
        self.assertEqual(first["evidence"]["data_fingerprint"], second["evidence"]["data_fingerprint"])
        self.assertEqual(first["points"][0]["id"], second["points"][0]["id"])

        changed = shape_research_result(spec, [{"label": "51job", "value": 13}], 20, context)
        self.assertNotEqual(first["evidence"]["id"], changed["evidence"]["id"])

    def test_month_points_keep_chronological_order(self) -> None:
        spec = resolve_query("recruitment_record_count", "publish_month")
        rows = [
            {"month": "2025-02", "value": 50},
            {"month": "2025-01", "value": 100},
        ]
        result = shape_research_result(spec, rows, 150, {"quality_layers": []})
        self.assertEqual([point["label"] for point in result["points"]], ["2025-01", "2025-02"])


if __name__ == "__main__":
    unittest.main()
