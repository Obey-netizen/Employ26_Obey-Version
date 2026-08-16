"""Public export-scope guards for immutable analysis sources."""

from __future__ import annotations

from dataclasses import dataclass


DETAIL_EXPORT_ROW_LIMIT = 500


@dataclass(frozen=True)
class ExportCreationOutcome:
    code: str
    message: str


def create_detail_export(*, estimated_rows: int) -> ExportCreationOutcome:
    if estimated_rows > DETAIL_EXPORT_ROW_LIMIT:
        return ExportCreationOutcome(
            code="detail_export_row_limit",
            message="超过单次 500 条明细导出限制",
        )
    return ExportCreationOutcome(code="created", message="导出范围已确认")
