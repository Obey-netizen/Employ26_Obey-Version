"""Safe CSV rendering for frozen, public export sources."""

from __future__ import annotations

import csv
from dataclasses import dataclass
from io import StringIO
from typing import Any


@dataclass(frozen=True)
class CsvArtifact:
    content: bytes
    manifest: dict[str, Any]


def _cell(value: object) -> object:
    if isinstance(value, str) and value[:1] in {"=", "+", "-", "@"}:
        return f"'{value}"
    return value


def render_csv(*, title: str, columns: list[str], rows: list[dict[str, object]], applied_filters: dict[str, list[str]]) -> CsvArtifact:
    buffer = StringIO(newline="")
    writer = csv.writer(buffer)
    writer.writerow(columns)
    for row in rows:
        writer.writerow([_cell(row.get(column, "")) for column in columns])
    return CsvArtifact(
        content=b"\xef\xbb\xbf" + buffer.getvalue().encode("utf-8"),
        manifest={"title": title, "applied_filters": applied_filters, "row_count": len(rows)},
    )
