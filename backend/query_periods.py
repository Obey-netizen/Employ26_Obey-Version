"""Canonical calendar periods and deterministic comparison helpers.

This module is deliberately independent of query planning and database access.
It turns a browser-safe period selection into inclusive calendar dates before a
registered query is resolved.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from numbers import Real
import re
from typing import Iterable


class InvalidPeriod(ValueError):
    """Raised when a period selection cannot represent a valid date range."""


class NonContinuousPeriods(InvalidPeriod):
    """Raised when a trend selection has a gap and no comparison was chosen."""


@dataclass(frozen=True)
class CanonicalPeriod:
    """An inclusive, validated date range with its user-selected period kind."""

    kind: str
    start: date
    end: date

    @property
    def dates(self) -> tuple[date, date]:
        """Return the inclusive start/end pair used by query adapters."""
        return (self.start, self.end)


_YEAR = re.compile(r"^(\d{4})$")
_HALF_YEAR = re.compile(r"^(\d{4})-H([12])$")
_QUARTER = re.compile(r"^(\d{4})-Q([1-4])$")
_MONTH = re.compile(r"^(\d{4})-(0[1-9]|1[0-2])$")
_NATURAL_KINDS = frozenset({"year", "half-year", "quarter", "month"})


def resolve_period(
    kind: str,
    anchor: str | None = None,
    start: str | date | None = None,
    end: str | date | None = None,
) -> CanonicalPeriod:
    """Resolve a natural or custom period to inclusive calendar boundaries.

    Natural periods must use their stable anchor (for example ``2025-H2``).
    Custom ranges instead require both ISO dates and no anchor, avoiding an
    ambiguous mixture of a named natural period and arbitrary boundaries.
    """
    if kind == "custom":
        if anchor is not None:
            raise InvalidPeriod("custom periods cannot have an anchor")
        resolved_start = _parse_date(start, "start")
        resolved_end = _parse_date(end, "end")
        if resolved_start > resolved_end:
            raise InvalidPeriod("period end must not be before its start")
        return CanonicalPeriod(kind=kind, start=resolved_start, end=resolved_end)

    if kind not in _NATURAL_KINDS:
        raise InvalidPeriod(f"unsupported period kind: {kind}")
    if start is not None or end is not None:
        raise InvalidPeriod("natural periods use an anchor instead of custom dates")
    if not isinstance(anchor, str):
        raise InvalidPeriod("natural periods require an anchor")

    if kind == "year":
        match = _YEAR.fullmatch(anchor)
        if match:
            year = int(match.group(1))
            _require_supported_year(year)
            return CanonicalPeriod(kind=kind, start=date(year, 1, 1), end=date(year, 12, 31))
    elif kind == "half-year":
        match = _HALF_YEAR.fullmatch(anchor)
        if match:
            year, half = int(match.group(1)), int(match.group(2))
            _require_supported_year(year)
            return (
                CanonicalPeriod(kind=kind, start=date(year, 1, 1), end=date(year, 6, 30))
                if half == 1
                else CanonicalPeriod(kind=kind, start=date(year, 7, 1), end=date(year, 12, 31))
            )
    elif kind == "quarter":
        match = _QUARTER.fullmatch(anchor)
        if match:
            year, quarter = int(match.group(1)), int(match.group(2))
            _require_supported_year(year)
            first_month = (quarter - 1) * 3 + 1
            last_month = first_month + 2
            return CanonicalPeriod(
                kind=kind,
                start=date(year, first_month, 1),
                end=_last_day_of_month(year, last_month),
            )
    else:
        match = _MONTH.fullmatch(anchor)
        if match:
            year, month = int(match.group(1)), int(match.group(2))
            _require_supported_year(year)
            return CanonicalPeriod(
                kind=kind,
                start=date(year, month, 1),
                end=_last_day_of_month(year, month),
            )

    raise InvalidPeriod(f"invalid {kind} anchor: {anchor}")


def validate_trend_periods(
    periods: Iterable[CanonicalPeriod],
    *,
    comparison: CanonicalPeriod | None = None,
) -> tuple[CanonicalPeriod, ...]:
    """Return chronologically ordered trend periods or require comparison mode.

    A multi-period trend is meaningful only when every selected period begins
    immediately after the previous one. A caller may deliberately compare two
    discontinuous periods by supplying an explicit comparison period instead.
    """
    ordered = tuple(sorted(periods, key=lambda period: (period.start, period.end)))
    if not ordered:
        raise InvalidPeriod("a trend requires at least one period")
    if comparison is not None and not isinstance(comparison, CanonicalPeriod):
        raise InvalidPeriod("comparison must be a canonical period")

    continuous = all(
        previous.end + timedelta(days=1) == following.start
        for previous, following in zip(ordered, ordered[1:])
    )
    if not continuous and comparison is None:
        raise NonContinuousPeriods(
            "multi-period trends must be continuous; use an explicit comparison for gaps"
        )
    return ordered


def calculate_change_rate(
    *, current: Real | None,
    comparison: Real | None,
) -> float | None:
    """Return percentage change, or ``None`` when a rate cannot be calculated."""
    if current is None or comparison is None or comparison == 0:
        return None
    if not isinstance(current, Real) or not isinstance(comparison, Real):
        raise TypeError("current and comparison must be numeric or None")
    return float((current - comparison) / comparison * 100)


def format_change_rate(rate: float | None) -> str:
    """Render the product-required message for zero or missing baselines."""
    return "无法计算变化率" if rate is None else f"{rate:.1f}%"


def _parse_date(value: str | date | None, name: str) -> date:
    if isinstance(value, date):
        return value
    if not isinstance(value, str):
        raise InvalidPeriod(f"custom periods require a {name} date")
    try:
        return date.fromisoformat(value)
    except ValueError as exc:
        raise InvalidPeriod(f"invalid {name} date: {value}") from exc


def _last_day_of_month(year: int, month: int) -> date:
    if month == 12:
        return date(year, 12, 31)
    return date(year, month + 1, 1) - timedelta(days=1)


def _require_supported_year(year: int) -> None:
    if not 1 <= year <= 9999:
        raise InvalidPeriod(f"year is out of range: {year}")
