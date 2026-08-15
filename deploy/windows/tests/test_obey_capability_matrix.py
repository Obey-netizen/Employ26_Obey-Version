"""Contract tests for the formal OBEY read-only capability matrix."""

from __future__ import annotations

import json
import re
import unittest
from pathlib import Path


REQUIRED_AREAS = {
    "招聘数据",
    "职业匹配",
    "技能需求",
    "专业需求",
    "标注分析",
    "趋势变化",
    "数据明细",
    "数据字典",
}

REQUIRED_FIELDS = {
    "area",
    "control",
    "source",
    "field_or_view",
    "date_coverage",
    "filterable",
    "groupable",
    "exportable",
    "city_coverage",
    "coverage_evidence",
    "route",
    "decision",
    "evidence_path",
}

ROOT = Path(__file__).resolve().parents[3]
MATRIX_PATH = ROOT / "docs" / "verification" / "2026-08-15-obey-capability-matrix.md"
MATRIX_BLOCK = re.compile(r"<!-- OBEY_CAPABILITY_MATRIX\n(.*?)\n-->", re.DOTALL)


def load_capability_matrix() -> list[dict[str, str]]:
    """Load the machine-checkable control rows embedded in the formal matrix."""
    content = MATRIX_PATH.read_text(encoding="utf-8")
    match = MATRIX_BLOCK.search(content)
    if match is None:
        raise AssertionError("matrix is missing the OBEY_CAPABILITY_MATRIX evidence block")
    rows = json.loads(match.group(1))
    if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
        raise AssertionError("matrix evidence block must contain a JSON list of control rows")
    return rows


class ObeyCapabilityMatrixTests(unittest.TestCase):
    def test_matrix_covers_all_areas_and_has_evidence(self) -> None:
        self.assertTrue(MATRIX_PATH.is_file(), "matrix does not exist")
        rows = load_capability_matrix()
        self.assertEqual({row["area"] for row in rows}, REQUIRED_AREAS)
        self.assertTrue(
            all(
                row["decision"]
                in {"implement", "hide", "requires-separate-authorization"}
                for row in rows
            )
        )
        self.assertTrue(all(row["evidence_path"] for row in rows))

    def test_matrix_control_rows_are_unique_and_implemented_rows_are_proven(self) -> None:
        self.assertTrue(MATRIX_PATH.is_file(), "matrix does not exist")
        rows = load_capability_matrix()
        self.assertTrue(rows, "matrix must contain at least one control row")
        self.assertTrue(all(REQUIRED_FIELDS <= row.keys() for row in rows))
        controls = [(row["area"], row["control"]) for row in rows]
        self.assertEqual(len(controls), len(set(controls)), "duplicate area/control rows are not allowed")
        for row in rows:
            self.assertTrue(row["evidence_path"].strip(), f"{row['area']}/{row['control']} has blank evidence")
            if row["decision"] == "implement":
                self.assertNotEqual(row["source"], "未核验", f"{row['area']}/{row['control']} lacks a real source")
                self.assertNotEqual(row["route"], "未核验", f"{row['area']}/{row['control']} lacks a real route")


if __name__ == "__main__":
    unittest.main()
