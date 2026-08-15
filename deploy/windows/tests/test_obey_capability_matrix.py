"""Contract tests for the formal OBEY read-only capability matrix."""

from __future__ import annotations

import json
import re
import unittest
from copy import deepcopy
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
FIXED_VIEW_SOURCE = re.compile(r"public\.mv_dash_[a-z_]+")
REGISTRY_SOURCE = re.compile(r"research_registry\.py(?: \([a-z_]+\))?")
DOCUMENTED_RESEARCH_ROUTES = {
    "POST /api/research/query",
    "POST /api/research/samples",
    "GET /api/research/registry",
}
IMPLEMENT_CONTROL_ALLOWLIST = {
    ("招聘数据", "月份原始招聘信息记录数"): ("public.mv_dash_trends", "POST /api/research/query"),
    ("招聘数据", "平台原始招聘信息记录数"): ("public.mv_dash_platform_dist", "POST /api/research/query"),
    ("招聘数据", "城市 Top N 原始招聘信息记录数"): ("public.mv_dash_city_top", "POST /api/research/query"),
    ("职业匹配", "职业大类职业匹配招聘信息记录数"): ("public.mv_dash_occ_major", "POST /api/research/query"),
    ("职业匹配", "平台×职业大类"): ("public.mv_dash_occ_platform", "POST /api/research/query"),
    ("技能需求", "硬技能 Top N 关联条次"): ("public.mv_dash_hard_top", "POST /api/research/query"),
    ("技能需求", "软技能维度关联条次"): ("public.mv_dash_soft_dimension", "POST /api/research/query"),
    ("技能需求", "职业×硬技能类别"): ("public.mv_dash_hard_by_major", "POST /api/research/query"),
    ("技能需求", "城市×硬技能类别"): ("public.mv_dash_hard_by_city", "POST /api/research/query"),
    ("专业需求", "专业名称 Top N 关联条次"): ("public.mv_dash_major_name", "POST /api/research/query"),
    ("专业需求", "月份×专业名称关联条次"): ("public.mv_dash_trend_major_monthly", "POST /api/research/query"),
    ("趋势变化", "月度原始招聘信息记录趋势"): ("public.mv_dash_trends", "POST /api/research/query"),
    ("数据明细", "已登记聚合的有限招聘信息样本"): ("research_registry.py (bounded_detail)", "POST /api/research/samples"),
    ("数据字典", "研究注册表元数据"): ("research_registry.py", "GET /api/research/registry"),
}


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


def assert_implemented_controls_are_proven(rows: list[dict[str, str]]) -> None:
    """Require every implement row to match its audited local capability pair."""
    for row in rows:
        if not row["evidence_path"].strip():
            raise AssertionError(f"{row['area']}/{row['control']} has blank evidence")
        if row["decision"] == "implement":
            source = row["source"]
            route = row["route"]
            key = (row["area"], row["control"])
            expected = IMPLEMENT_CONTROL_ALLOWLIST.get(key)
            if not isinstance(source, str) or not source.strip() or source != source.strip():
                raise AssertionError(f"{row['area']}/{row['control']} lacks a real source")
            if not isinstance(route, str) or not route.strip() or route != route.strip():
                raise AssertionError(f"{row['area']}/{row['control']} lacks a real route")
            if not (FIXED_VIEW_SOURCE.fullmatch(source) or REGISTRY_SOURCE.fullmatch(source)):
                raise AssertionError(f"{row['area']}/{row['control']} has an unregistered source form")
            if route not in DOCUMENTED_RESEARCH_ROUTES:
                raise AssertionError(f"{row['area']}/{row['control']} has an undocumented research route")
            if expected is None or (source, route) != expected:
                raise AssertionError(f"{row['area']}/{row['control']} has an unapproved source/route pair")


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
        assert_implemented_controls_are_proven(rows)

        implemented_pairs = {
            (row["area"], row["control"])
            for row in rows
            if row["decision"] == "implement"
        }
        self.assertEqual(implemented_pairs, set(IMPLEMENT_CONTROL_ALLOWLIST))

    def test_implemented_control_rejects_blank_placeholder_and_fabricated_source_or_route(self) -> None:
        valid_row = next(row for row in load_capability_matrix() if row["decision"] == "implement")
        mutations = (
            ("source", "", "blank source"),
            ("source", "   ", "whitespace source"),
            ("source", "未核验", "placeholder source"),
            ("source", "public.mv_dash_invented", "fabricated source"),
            ("route", "", "blank route"),
            ("route", "   ", "whitespace route"),
            ("route", "未核验", "placeholder route"),
            ("route", "POST /api/research/invented", "fabricated route"),
        )
        for field, value, label in mutations:
            with self.subTest(label=label):
                mutated_row = deepcopy(valid_row)
                mutated_row[field] = value
                with self.assertRaises(AssertionError):
                    assert_implemented_controls_are_proven([mutated_row])


if __name__ == "__main__":
    unittest.main()
