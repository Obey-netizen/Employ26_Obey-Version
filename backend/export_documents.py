"""Safe PDF, DOCX, and ZIP exports from server-owned frozen analysis blocks."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timezone
from io import BytesIO
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape
from zipfile import ZIP_DEFLATED, ZipFile

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Inches, Pt
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from export_csv import render_csv
from export_xlsx import render_xlsx
from research_analysis_blocks import ResearchAnalysisBlock


@dataclass(frozen=True)
class DocumentArtifact:
    content: bytes
    manifest: dict[str, Any]


_FORMULA_PREFIXES = frozenset({"=", "+", "-", "@"})
_FONT_PATH = Path("C:/Windows/Fonts/simhei.ttf")


def _literal_text(value: object) -> str:
    if value is None:
        return ""
    return value.isoformat() if isinstance(value, (date, datetime)) else str(value)


def _safe_text(value: object) -> str:
    text = _literal_text(value)
    return "'" + text if text[:1] in _FORMULA_PREFIXES else text


def _paragraph_text(value: object) -> str:
    """Preserve dynamic values as literal text in ReportLab Paragraph markup."""

    return escape(_literal_text(value))


def _rows(block: ResearchAnalysisBlock) -> tuple[list[str], list[dict[str, object]]]:
    rows = block.table_reference.get("rows", [])
    if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
        raise ValueError("冻结分析块的表格数据无效")
    copied = [dict(row) for row in rows]
    return list(dict.fromkeys(key for row in copied for key in row if isinstance(key, str))), copied


def _register_font() -> str:
    """Use a local CJK font when present; fail closed rather than emit missing glyphs."""
    if not _FONT_PATH.exists():
        raise ValueError("PDF 导出环境缺少 SimHei 中文字体")
    name = "ObeySimHei"
    if name not in pdfmetrics.getRegisteredFontNames():
        pdfmetrics.registerFont(TTFont(name, str(_FONT_PATH)))
    return name


def render_pdf(*, research_id: str, blocks: list[ResearchAnalysisBlock]) -> DocumentArtifact:
    """Render a readable PDF without internal IDs, raw query metadata, or browser data."""
    font = _register_font()
    buffer = BytesIO()
    document = SimpleDocTemplate(buffer, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=18 * mm, bottomMargin=18 * mm)
    styles = getSampleStyleSheet()
    title = ParagraphStyle("obey-title", parent=styles["Title"], fontName=font, fontSize=18, leading=26, textColor=colors.HexColor("#25364A"))
    heading = ParagraphStyle("obey-heading", parent=styles["Heading2"], fontName=font, fontSize=13, leading=20, textColor=colors.HexColor("#25364A"))
    body = ParagraphStyle("obey-body", parent=styles["BodyText"], fontName=font, fontSize=9, leading=15)
    story: list[object] = [Paragraph("研究分析块导出", title), Spacer(1, 6), Paragraph("导出范围：服务端冻结的研究分析块；不包含内部查询标识、关联编号或浏览器提交的数据。", body), Spacer(1, 10)]
    for number, block in enumerate(blocks, start=1):
        columns, rows = _rows(block)
        story += [Paragraph(f"{number}. {_paragraph_text(block.title)}", heading)]
        story += [Paragraph(f"研究 ID：{_paragraph_text(research_id)}", body)]
        story += [Paragraph(f"分析块 ID：{_paragraph_text(block.id)}", body)]
        if block.user_note:
            story += [Paragraph(f"人工说明：{_paragraph_text(block.user_note)}", body)]
        data = [[Paragraph(_paragraph_text(column), body) for column in columns]]
        for row in rows:
            data.append([Paragraph(_paragraph_text(row.get(column, "")), body) for column in columns])
        if columns:
            widths = [170 * mm / len(columns)] * len(columns)
            table = Table(data, colWidths=widths, repeatRows=1)
            table.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#E5EDF3")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#25364A")),
                ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#C7D3DD")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]))
            story += [Spacer(1, 5), table]
        story += [Spacer(1, 12)]
    document.build(story)
    return DocumentArtifact(content=buffer.getvalue(), manifest={"format": "pdf", "block_count": len(blocks)})


def render_docx(*, research_id: str, blocks: list[ResearchAnalysisBlock]) -> DocumentArtifact:
    """Build an editable DOCX with explicit typography and only public frozen content."""
    del research_id
    document = Document()
    section = document.sections[0]
    section.top_margin = section.bottom_margin = Inches(0.7)
    section.left_margin = section.right_margin = Inches(0.75)
    normal = document.styles["Normal"]
    normal.font.name = "Microsoft YaHei"
    normal.font.size = Pt(10)
    title = document.add_heading("研究分析块导出", level=0)
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    document.add_paragraph("导出范围：服务端冻结的研究分析块；不包含内部查询标识、关联编号或浏览器提交的数据。")
    for number, block in enumerate(blocks, start=1):
        columns, rows = _rows(block)
        document.add_heading(f"{number}. {_safe_text(block.title)}", level=1)
        if block.user_note:
            document.add_paragraph(f"人工说明：{_safe_text(block.user_note)}")
        if columns:
            table = document.add_table(rows=1, cols=len(columns))
            table.style = "Light Shading Accent 1"
            for index, column in enumerate(columns):
                table.rows[0].cells[index].text = _safe_text(column)
            for row in rows:
                cells = table.add_row().cells
                for index, column in enumerate(columns):
                    cells[index].text = _safe_text(row.get(column, ""))
    document.core_properties.author = "Employ26"
    document.core_properties.title = "研究分析块导出"
    buffer = BytesIO()
    document.save(buffer)
    return DocumentArtifact(content=buffer.getvalue(), manifest={"format": "docx", "block_count": len(blocks)})


def render_zip(*, research_id: str, blocks: list[ResearchAnalysisBlock]) -> DocumentArtifact:
    """Package only generated research artifacts using a flat, allow-listed manifest."""
    csv_parts: list[bytes] = []
    for block in blocks:
        columns, rows = _rows(block)
        csv_parts.append(render_csv(title=block.title, columns=columns, rows=rows, applied_filters={}).content)
    csv_content = b"\n".join(csv_parts) if csv_parts else b"\xef\xbb\xbf"
    xlsx = render_xlsx(research_id=research_id, blocks=blocks).content
    pdf = render_pdf(research_id=research_id, blocks=blocks).content
    docx = render_docx(research_id=research_id, blocks=blocks).content
    readme = "冻结研究分析块导出包。仅包含服务端生成的 CSV、XLSX、PDF 与 DOCX，不含内部任务、查询或服务端路径信息。\n".encode("utf-8")
    buffer = BytesIO()
    with ZipFile(buffer, "w", compression=ZIP_DEFLATED, compresslevel=6) as archive:
        for name, content in (("研究分析.csv", csv_content), ("研究分析.xlsx", xlsx), ("研究分析.pdf", pdf), ("研究分析.docx", docx), ("导出说明.txt", readme)):
            archive.writestr(name, content)
    return DocumentArtifact(content=buffer.getvalue(), manifest={"format": "zip", "block_count": len(blocks)})
