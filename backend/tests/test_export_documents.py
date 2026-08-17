"""Parse-level and containment verification for PDF, DOCX, and ZIP exports."""

from __future__ import annotations

from io import BytesIO
import unittest
from zipfile import ZipFile

from docx import Document
from pypdf import PdfReader

from export_documents import render_docx, render_pdf, render_zip
from tests.test_export_xlsx import make_block


class DocumentExportTests(unittest.TestCase):
    def setUp(self) -> None:
        self.block = make_block()

    def test_pdf_is_parseable_and_contains_the_frozen_block_title(self) -> None:
        artifact = render_pdf(research_id="research-documents", blocks=[self.block])

        self.assertTrue(artifact.content.startswith(b"%PDF-"))
        reader = PdfReader(BytesIO(artifact.content))
        self.assertGreaterEqual(len(reader.pages), 1)
        self.assertIn(self.block.title, "\n".join(page.extract_text() or "" for page in reader.pages))
        self.assertNotIn("cor-xlsx-test", artifact.content.decode("latin-1", errors="ignore"))

    def test_pdf_renders_markup_like_source_ids_as_literal_text(self) -> None:
        """Leaving source IDs as Paragraph markup would alter their displayed identity."""

        research_id = "r<b>bold</b>&amp;"
        block_id = "blk<i>literal</i>&amp;"
        block = self.block.model_copy(update={"id": block_id})
        artifact = render_pdf(research_id=research_id, blocks=[block])
        text = "\n".join(page.extract_text() or "" for page in PdfReader(BytesIO(artifact.content)).pages)

        self.assertIn(f"研究 ID：{research_id}", text)
        self.assertIn(f"分析块 ID：{block_id}", text)

    def test_pdf_preserves_formula_like_source_ids_without_spreadsheet_apostrophes(self) -> None:
        """Spreadsheet formula guards must not alter literal identifiers rendered in a PDF."""

        for prefix in ("=", "+", "-", "@"):
            with self.subTest(prefix=prefix):
                research_id = f"{prefix}research-literal"
                block_id = f"{prefix}block-literal"
                block = self.block.model_copy(update={"id": block_id})
                artifact = render_pdf(research_id=research_id, blocks=[block])
                text = "\n".join(page.extract_text() or "" for page in PdfReader(BytesIO(artifact.content)).pages)

                self.assertIn(f"研究 ID：{research_id}", text)
                self.assertIn(f"分析块 ID：{block_id}", text)
                self.assertNotIn(f"研究 ID：'{research_id}", text)
                self.assertNotIn(f"分析块 ID：'{block_id}", text)

    def test_docx_is_openable_and_preserves_safe_text_as_text(self) -> None:
        artifact = render_docx(research_id="research-documents", blocks=[self.block])

        document = Document(BytesIO(artifact.content))
        text = "\n".join(paragraph.text for paragraph in document.paragraphs)
        self.assertIn(self.block.title, text)
        self.assertIn("'=unsafe", "\n".join(cell.text for table in document.tables for row in table.rows for cell in row.cells))
        self.assertNotIn("cor-xlsx-test", text)
        self.assertGreaterEqual(len(document.tables), 1)

    def test_zip_contains_only_expected_flat_research_artifacts(self) -> None:
        artifact = render_zip(research_id="research-documents", blocks=[self.block])

        with ZipFile(BytesIO(artifact.content)) as archive:
            names = archive.namelist()
            self.assertEqual(names, ["研究分析.csv", "研究分析.xlsx", "研究分析.pdf", "研究分析.docx", "导出说明.txt"])
            self.assertTrue(all(".." not in name and "/" not in name and "\\" not in name for name in names))
            self.assertIn("冻结研究分析块", archive.read("导出说明.txt").decode("utf-8"))
            self.assertTrue(archive.read("研究分析.pdf").startswith(b"%PDF-"))
            self.assertTrue(archive.read("研究分析.docx").startswith(b"PK"))


if __name__ == "__main__":
    unittest.main()
