"""Public-only contracts for data-center dashboard queries.

These models deliberately describe browser-safe identifiers and aggregated output.
Query planning, physical sources, caches, fingerprints, and internal versions stay
behind the server boundary.
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Annotated, Literal, TypeAlias

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


BoardId: TypeAlias = Literal[
    "jobs",
    "occupations",
    "skills",
    "major",
    "annotations",
    "trends",
    "detail",
    "dictionary",
]
SortOption: TypeAlias = Literal[
    "value",
    "-value",
    "label",
    "-label",
    "period",
    "-period",
]
PeriodKind: TypeAlias = Literal["month", "quarter", "year", "custom"]
ChartSelection: TypeAlias = Literal["table", "bar", "line", "map", "stacked_bar"]
QueryErrorCode: TypeAlias = Literal[
    "invalid_request",
    "unsupported_capability",
    "no_results",
    "busy",
    "timeout",
    "query_failed",
]
PublicScalar: TypeAlias = str | int | float | bool | None

_PUBLIC_IDENTIFIER = r"^[a-z][a-z0-9_]{0,63}$"
_CORRELATION_ID = r"^cor-[A-Za-z0-9][A-Za-z0-9-]{2,63}$"
_FROZEN_SOURCE_ID = r"^src-[A-Za-z0-9_-]{16,128}$"
_FORBIDDEN_OUTPUT_FIELDS = frozenset(
    {
        "sql",
        "source_view",
        "physical_source",
        "cache_key",
        "fingerprint",
        "data_fingerprint",
        "internal_version",
        "adapter_version",
    }
)


class _PublicContract(BaseModel):
    """Reject unknown fields so browser payloads cannot carry internal metadata."""

    model_config = ConfigDict(extra="forbid")


class CanonicalPeriod(_PublicContract):
    kind: PeriodKind
    start: date
    end: date

    @model_validator(mode="after")
    def end_is_not_before_start(self) -> "CanonicalPeriod":
        if self.end < self.start:
            raise ValueError("period end must not be before its start")
        return self


class AppliedFilter(_PublicContract):
    field: Annotated[str, Field(pattern=_PUBLIC_IDENTIFIER)]
    label: Annotated[str, Field(min_length=1, max_length=120)]
    values: list[Annotated[str, Field(min_length=1, max_length=120)]] = Field(
        default_factory=list,
        max_length=100,
    )


class DashboardQueryRequest(_PublicContract):
    board_id: BoardId
    metric_id: Annotated[str, Field(pattern=_PUBLIC_IDENTIFIER)]
    period: CanonicalPeriod | None = None
    filters: list[AppliedFilter] = Field(default_factory=list, max_length=20)
    group_by: Annotated[str | None, Field(pattern=_PUBLIC_IDENTIFIER)] = None
    sort: SortOption = "value"
    page: Annotated[int, Field(ge=1)] = 1
    page_size: Annotated[int, Field(ge=1, le=500)] = 50
    chart_selection: list[ChartSelection] = Field(default_factory=lambda: ["table"])


class DashboardQueryResult(_PublicContract):
    rows: list[dict[str, PublicScalar]] = Field(default_factory=list)
    period: CanonicalPeriod | None = None
    filters: list[AppliedFilter] = Field(default_factory=list)
    page: Annotated[int, Field(ge=1)]
    page_size: Annotated[int, Field(ge=1, le=500)]
    total: Annotated[int, Field(ge=0)]
    data_updated_at: datetime | None = None
    chart_data: list[dict[str, PublicScalar]] = Field(default_factory=list)
    table_data: list[dict[str, PublicScalar]] = Field(default_factory=list)
    correlation_id: Annotated[str, Field(pattern=_CORRELATION_ID)]
    frozen_source_id: Annotated[str | None, Field(pattern=_FROZEN_SOURCE_ID)] = None

    @field_validator("rows", "chart_data", "table_data")
    @classmethod
    def contains_no_internal_query_metadata(
        cls,
        rows: list[dict[str, PublicScalar]],
    ) -> list[dict[str, PublicScalar]]:
        for row in rows:
            forbidden = _FORBIDDEN_OUTPUT_FIELDS.intersection(row)
            if forbidden:
                raise ValueError(
                    "public query output cannot include internal fields: "
                    + ", ".join(sorted(forbidden))
                )
        return rows


class QueryError(_PublicContract):
    code: QueryErrorCode
    message: Annotated[str, Field(min_length=1, max_length=500)]
    correlation_id: Annotated[str, Field(pattern=_CORRELATION_ID)]
    retryable: bool = False
