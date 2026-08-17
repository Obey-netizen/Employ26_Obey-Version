"""Behavioral coverage for Markdown exports from frozen analysis blocks."""

from __future__ import annotations

import unittest

from export_markdown import render_markdown
from research_analysis_blocks import ResearchAnalysisBlock


def make_block(*, rows: object | None = None) -> ResearchAnalysisBlock:
    return ResearchAnalysisBlock(
        id="blk-markdown-test",
        title="广东城市招聘量",
        user_note="仅使用已冻结结果",
        created_at="2026-08-17T08:30:00+00:00",
        revision=1,
        query_reference={
            "filters": [{"field": "city", "values": ["440300"]}],
            "correlationId": "internal-correlation-id",
        },
        table_reference={
            "rows": [{"城市": "深圳市", "数量": 12, "备注": "=unsafe"}] if rows is None else rows,
        },
        chart_reference={"rows": []},
    )


class MarkdownExportTests(unittest.TestCase):
    def test_markdown_contains_only_public_frozen_block_content(self) -> None:
        """Removing frozen IDs, filters, or formula escaping would make this public artifact unsafe or incomplete."""

        artifact = render_markdown(research_id="research-markdown", blocks=[make_block()])
        content = artifact.content.decode("utf-8")

        self.assertIn("# 研究分析块导出", content)
        self.assertIn("广东城市招聘量", content)
        self.assertIn("研究 ID：research-markdown", content)
        self.assertIn("分析块 ID：blk-markdown-test", content)
        self.assertIn("城市：440300", content)
        self.assertIn("| 城市 | 数量 | 备注 |", content)
        self.assertIn("'=unsafe", content)
        self.assertNotIn("内部关联编号", content)
        self.assertNotIn("internal-correlation-id", content)
        self.assertEqual(artifact.manifest, {"format": "markdown", "block_count": 1})

    def test_markdown_rejects_invalid_frozen_table_rows(self) -> None:
        """Accepting non-row frozen data would create an artifact from an invalid server snapshot."""

        with self.assertRaisesRegex(ValueError, "^冻结分析块的表格数据无效$"):
            render_markdown(research_id="research-markdown", blocks=[make_block(rows="bad")])


if __name__ == "__main__":
    unittest.main()
