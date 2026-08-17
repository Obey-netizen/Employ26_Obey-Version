"""Safe Markdown rendering for server-owned frozen research analysis blocks."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime
from typing import Any

from research_analysis_blocks import ResearchAnalysisBlock


_FORMULA_PREFIXES = frozenset({"=", "+", "-", "@"})
_FILTER_LABELS = {"city": "城市"}


@dataclass(frozen=True)
class MarkdownArtifact:
    content: bytes
    manifest: dict[str, Any]


def _safe_text(value: object) -> str:
    if value is None:
        text = ""
    elif isinstance(value, (date, datetime)):
        text = value.isoformat()
    else:
        text = str(value)
    return "'" + text if text[:1] in _FORMULA_PREFIXES else text


def _markdown_cell(value: object) -> str:
    return _safe_text(value).replace("\\", "\\\\").replace("|", "\\|").replace("\r\n", "<br>").replace("\n", "<br>").replace("\r", "<br>")


def _rows(block: ResearchAnalysisBlock) -> tuple[list[str], list[dict[str, object]]]:
    rows = block.table_reference.get("rows", [])
    if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
        raise ValueError("冻结分析块的表格数据无效")
    copied = [dict(row) for row in rows]
    columns = list(dict.fromkeys(key for row in copied for key in row if isinstance(key, str)))
    return columns, copied


def _filters(block: ResearchAnalysisBlock) -> list[str]:
    raw_filters = block.query_reference.get("filters", [])
    if not isinstance(raw_filters, list):
        return []
    rendered: list[str] = []
    for item in raw_filters:
        if not isinstance(item, dict) or not isinstance(item.get("values"), list):
            continue
        field = item.get("field")
        label = _FILTER_LABELS.get(field, str(field))
        rendered.append(f"{_markdown_cell(label)}：{', '.join(_markdown_cell(value) for value in item['values'])}")
    return rendered


def render_markdown(*, research_id: str, blocks: list[ResearchAnalysisBlock]) -> MarkdownArtifact:
    """Render public content exclusively from server-owned frozen analysis blocks."""

    lines = ["# 研究分析块导出", ""]
    for number, block in enumerate(blocks, start=1):
        columns, rows = _rows(block)
        lines.extend([
            f"## {number}. {_markdown_cell(block.title)}",
            "",
            f"- 研究 ID：{_markdown_cell(research_id)}",
            f"- 分析块 ID：{_markdown_cell(block.id)}",
            f"- 冻结时间：{_markdown_cell(block.created_at)}",
        ])
        if block.user_note:
            lines.append(f"- 人工说明：{_markdown_cell(block.user_note)}")
        lines.extend(f"- {item}" for item in _filters(block))
        if columns:
            lines.extend([
                "",
                "| " + " | ".join(_markdown_cell(column) for column in columns) + " |",
                "| " + " | ".join("---" for _ in columns) + " |",
            ])
            lines.extend("| " + " | ".join(_markdown_cell(row.get(column, "")) for column in columns) + " |" for row in rows)
        lines.append("")
    lines.append("限制：本文件来自服务端冻结分析块，不代表未实现的完整研究快照。")
    return MarkdownArtifact(
        content=("\n".join(lines) + "\n").encode("utf-8"),
        manifest={"format": "markdown", "block_count": len(blocks)},
    )
