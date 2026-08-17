"""Parse-level verification for research XLSX export artifacts."""

from __future__ import annotations

from datetime import date, datetime, timezone
from io import BytesIO
import unittest

from openpyxl import load_workbook

from export_xlsx import render_xlsx
from research_analysis_blocks import ResearchAnalysisBlock


def make_block(*, title: str = "广东城市招聘量") -> ResearchAnalysisBlock:
    return ResearchAnalysisBlock(
        id="blk-xlsx-test",
        title=title,
        user_note="用于复核的冻结查询结果。",
        created_at=datetime(2026, 8, 16, tzinfo=timezone.utc).isoformat(),
        revision=1,
        query_reference={
            "period": {"kind": "month", "start": "2026-07-01", "end": "2026-07-31"},
            "filters": [{"field": "city", "label": "城市", "values": ["440300"]}],
            "dataUpdatedAt": "2026-08-15T00:00:00+00:00",
            "correlationId": "cor-xlsx-test",
        },
        table_reference={"rows": [
            {"城市": "深圳市", "数量": 12, "比例": 0.125, "发布日期": date(2026, 7, 1), "备注": "=unsafe"},
        ]},
        chart_reference={"rows": []},
    )


class XlsxExportTests(unittest.TestCase):
    def test_workbook_has_required_sheets_and_typed_cells(self) -> None:
        artifact = render_xlsx(research_id="research-xlsx", blocks=[make_block()])

        workbook = load_workbook(BytesIO(artifact.content), data_only=False, keep_vba=False)
        self.assertEqual(workbook.sheetnames[:2], ["研究说明", "分析块索引"])
        self.assertIsInstance(workbook["分析块索引"]["C2"].value, int)
        self.assertIsInstance(workbook["广东城市招聘量"]["C2"].value, int)
        self.assertIsInstance(workbook["广东城市招聘量"]["D2"].value, float)
        self.assertIsInstance(workbook["广东城市招聘量"]["E2"].value, datetime)
        self.assertEqual(workbook["广东城市招聘量"]["F2"].value, "'=unsafe")
        self.assertEqual(workbook["广东城市招聘量"]["D2"].number_format, "0.0%")
        self.assertEqual(workbook["广东城市招聘量"]["E2"].number_format, "yyyy-mm-dd")
        self.assertEqual(workbook["分析块索引"].freeze_panes, "A2")
        self.assertEqual(workbook["广东城市招聘量"].freeze_panes, "A2")
        self.assertEqual(workbook["广东城市招聘量"].auto_filter.ref, "A1:F2")
        self.assertIsNone(workbook.vba_archive)
        self.assertFalse(workbook._external_links)
        self.assertEqual(artifact.manifest["block_count"], 1)

    def test_sheet_names_are_unique_sanitized_and_internal_metadata_is_not_exported(self) -> None:
        blocks = [make_block(title="研究:城市/结果?"), make_block(title="研究:城市/结果?")]
        artifact = render_xlsx(research_id="research-xlsx", blocks=blocks)

        workbook = load_workbook(BytesIO(artifact.content), data_only=False, keep_vba=False)
        result_sheets = workbook.sheetnames[2:]
        self.assertEqual(len(result_sheets), 2)
        self.assertEqual(len(set(result_sheets)), 2)
        self.assertTrue(all(len(name) <= 31 and not any(char in name for char in "[]:*?\\/") for name in result_sheets))
        self.assertNotIn("cor-xlsx-test", artifact.content.decode("latin-1", errors="ignore"))
        self.assertNotIn("source_view", artifact.content.decode("latin-1", errors="ignore"))


if __name__ == "__main__":
    unittest.main()
