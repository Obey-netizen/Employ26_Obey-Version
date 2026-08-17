"""Safe, typed XLSX exports derived only from frozen research analysis blocks."""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date, datetime, timezone
from io import BytesIO
from typing import Any

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from research_analysis_blocks import ResearchAnalysisBlock


@dataclass(frozen=True)
class XlsxArtifact:
    content: bytes
    manifest: dict[str, Any]


_INVALID_SHEET_CHARACTERS = re.compile(r"[\\/:*?\[\]]")
_FORMULA_PREFIXES = frozenset({"=", "+", "-", "@"})
_TITLE_FILL = PatternFill("solid", fgColor="25364A")
_HEADER_FILL = PatternFill("solid", fgColor="E5EDF3")
_THIN_BORDER = Border(bottom=Side(style="thin", color="C7D3DD"))


def _safe_cell(value: object) -> object:
    if isinstance(value, str) and value[:1] in _FORMULA_PREFIXES:
        return "'" + value
    if isinstance(value, date) and not isinstance(value, datetime):
        return datetime.combine(value, datetime.min.time())
    if isinstance(value, datetime) and value.tzinfo is not None:
        return value.astimezone(timezone.utc).replace(tzinfo=None)
    return value


def _parse_datetime(value: object) -> datetime | None:
    if not isinstance(value, str):
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return parsed.astimezone(timezone.utc).replace(tzinfo=None) if parsed.tzinfo else parsed
    except ValueError:
        return None


def _sheet_name(title: str, used_names: set[str]) -> str:
    base = _INVALID_SHEET_CHARACTERS.sub("-", title).strip(" '") or "分析块"
    base = base[:31]
    candidate = base
    suffix = 2
    while candidate in used_names:
        ending = f"-{suffix}"
        candidate = base[: 31 - len(ending)] + ending
        suffix += 1
    used_names.add(candidate)
    return candidate


def _columns(rows: list[dict[str, object]]) -> list[str]:
    return list(dict.fromkeys(column for row in rows for column in row if isinstance(column, str)))


def _is_ratio_header(header: str) -> bool:
    normalized = header.casefold()
    return "比例" in header or normalized.endswith("率") or "percent" in normalized or "ratio" in normalized


def _is_date_header(header: str) -> bool:
    normalized = header.casefold()
    return "日期" in header or "时间" in header or "date" in normalized or "time" in normalized


def _style_header(sheet: object, row: int, columns: int) -> None:
    for index in range(1, columns + 1):
        cell = sheet.cell(row=row, column=index)
        cell.font = Font(name="Microsoft YaHei", bold=True, color="FFFFFF")
        cell.fill = _TITLE_FILL if row == 1 and columns == 1 else _HEADER_FILL
        if row != 1 or columns != 1:
            cell.font = Font(name="Microsoft YaHei", bold=True, color="25364A")
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = _THIN_BORDER


def _configure_table(sheet: object, *, header_row: int, last_row: int, column_count: int) -> None:
    sheet.freeze_panes = f"A{header_row + 1}"
    sheet.auto_filter.ref = f"A{header_row}:{get_column_letter(column_count)}{max(last_row, header_row)}"
    sheet.sheet_view.showGridLines = False
    for index in range(1, column_count + 1):
        sheet.column_dimensions[get_column_letter(index)].width = min(42, max(12, 16))


def render_xlsx(*, research_id: str, blocks: list[ResearchAnalysisBlock]) -> XlsxArtifact:
    """Create a macro-free workbook from server-owned frozen block snapshots.

    ``research_id`` is intentionally accepted only for server-side association;
    it is not written to the workbook because it is an internal technical ID.
    """

    del research_id
    workbook = Workbook()
    overview = workbook.active
    overview.title = "研究说明"
    index = workbook.create_sheet("分析块索引")
    used_names = {"研究说明", "分析块索引"}

    overview.append(["研究导出说明"])
    overview["A1"].font = Font(name="Microsoft YaHei", size=16, bold=True, color="FFFFFF")
    overview["A1"].fill = _TITLE_FILL
    overview["A1"].alignment = Alignment(horizontal="left", vertical="center")
    overview.row_dimensions[1].height = 28
    overview.append(["导出范围", "服务端冻结的研究分析块；不包含任意明细或内部查询元数据。"])
    overview.append(["工作簿结构", "研究说明、分析块索引，以及每个分析块对应的一张结果表。"])
    overview.append(["数据处理", "文本公式前缀已转义；日期、数量和比例保留可编辑的数据类型。"])
    overview.append(["生成时间", datetime.now(timezone.utc).replace(tzinfo=None)])
    overview["B5"].number_format = "yyyy-mm-dd hh:mm"
    overview.column_dimensions["A"].width = 18
    overview.column_dimensions["B"].width = 78
    overview.sheet_view.showGridLines = False

    index_headers = ["序号", "分析块标题", "冻结行数", "创建时间", "筛选条件", "人工说明"]
    index.append(index_headers)
    _style_header(index, 1, len(index_headers))
    index.sheet_view.showGridLines = False

    sheet_names: list[str] = []
    for ordinal, block in enumerate(blocks, start=1):
        rows = block.table_reference.get("rows", [])
        if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
            raise ValueError("冻结分析块的表格数据无效")
        typed_rows = [dict(row) for row in rows]
        filters = block.query_reference.get("filters", [])
        filter_text = "；".join(
            f"{item.get('label', item.get('field', '筛选'))}：{'、'.join(str(value) for value in item.get('values', []))}"
            for item in filters
            if isinstance(item, dict) and isinstance(item.get("values"), list)
        ) or "未设置"
        index.append([
            ordinal,
            _safe_cell(block.title),
            len(typed_rows),
            _parse_datetime(block.created_at) or block.created_at,
            _safe_cell(filter_text),
            _safe_cell(block.user_note),
        ])
        index.cell(row=ordinal + 1, column=4).number_format = "yyyy-mm-dd hh:mm"
        sheet_name = _sheet_name(block.title, used_names)
        sheet_names.append(sheet_name)
        sheet = workbook.create_sheet(sheet_name)
        headers = ["序号", *_columns(typed_rows)]
        sheet.append(headers)
        _style_header(sheet, 1, len(headers))
        for row_number, row in enumerate(typed_rows, start=1):
            sheet.append([row_number, *[_safe_cell(row.get(header, "")) for header in headers[1:]]])
        for header_index, header in enumerate(headers[1:], start=2):
            if _is_ratio_header(header):
                for row_index in range(2, sheet.max_row + 1):
                    sheet.cell(row=row_index, column=header_index).number_format = "0.0%"
            elif _is_date_header(header):
                for row_index in range(2, sheet.max_row + 1):
                    sheet.cell(row=row_index, column=header_index).number_format = "yyyy-mm-dd"
        _configure_table(sheet, header_row=1, last_row=sheet.max_row, column_count=len(headers))

    _configure_table(index, header_row=1, last_row=index.max_row, column_count=len(index_headers))
    for column in range(1, len(index_headers) + 1):
        index.column_dimensions[get_column_letter(column)].width = (12 if column in {1, 3} else 24)
    workbook.properties.creator = "Employ26"
    workbook.properties.title = "研究分析块导出"
    buffer = BytesIO()
    workbook.save(buffer)
    return XlsxArtifact(
        content=buffer.getvalue(),
        manifest={"block_count": len(blocks), "sheet_names": sheet_names, "format": "xlsx"},
    )
