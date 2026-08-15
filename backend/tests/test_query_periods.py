"""Boundary tests for canonical dashboard time periods and comparisons."""

from __future__ import annotations

from datetime import date
import unittest

from query_periods import (
    InvalidPeriod,
    NonContinuousPeriods,
    calculate_change_rate,
    format_change_rate,
    resolve_period,
    validate_trend_periods,
)


class QueryPeriodTests(unittest.TestCase):
    def test_natural_periods_and_zero_baseline_are_deterministic(self) -> None:
        """A wrong calendar boundary or zero division must fail this test."""
        self.assertEqual(
            resolve_period("half-year", "2025-H2").dates,
            (date(2025, 7, 1), date(2025, 12, 31)),
        )
        self.assertEqual(
            resolve_period("quarter", "2024-Q1").dates,
            (date(2024, 1, 1), date(2024, 3, 31)),
        )
        self.assertIsNone(calculate_change_rate(current=8, comparison=0))
        self.assertEqual(format_change_rate(None), "无法计算变化率")

    def test_year_month_and_custom_ranges_are_inclusive(self) -> None:
        """Replacing real month-end calculation with a fixed day must fail this test."""
        self.assertEqual(
            resolve_period("year", "2024").dates,
            (date(2024, 1, 1), date(2024, 12, 31)),
        )
        self.assertEqual(
            resolve_period("month", "2024-02").dates,
            (date(2024, 2, 1), date(2024, 2, 29)),
        )
        self.assertEqual(
            resolve_period("custom", start="2024-02-10", end="2024-02-20").dates,
            (date(2024, 2, 10), date(2024, 2, 20)),
        )

    def test_invalid_or_reversed_periods_are_rejected(self) -> None:
        """Accepting malformed anchors or backwards custom dates must fail this test."""
        for args in (
            ("year", "0000", None, None),
            ("quarter", "2024-Q5", None, None),
            ("month", "2024-13", None, None),
            ("custom", None, "2024-03-02", "2024-03-01"),
            ("custom", "2024-01", "2024-01-01", "2024-01-31"),
        ):
            with self.subTest(args=args), self.assertRaises(InvalidPeriod):
                resolve_period(*args)

    def test_discontinuous_trends_require_an_explicit_comparison(self) -> None:
        """Allowing a gap to render as a trend without comparison must fail this test."""
        january = resolve_period("month", "2024-01")
        february = resolve_period("month", "2024-02")
        march = resolve_period("month", "2024-03")

        self.assertEqual(validate_trend_periods([february, january]), (january, february))
        with self.assertRaises(NonContinuousPeriods):
            validate_trend_periods([january, march])
        self.assertEqual(
            validate_trend_periods([january, march], comparison=january),
            (january, march),
        )

    def test_missing_baseline_never_reports_an_infinite_change_rate(self) -> None:
        """Returning infinity for an absent baseline must fail this test."""
        self.assertIsNone(calculate_change_rate(current=8, comparison=None))
        self.assertEqual(calculate_change_rate(current=15, comparison=12), 25.0)
        self.assertEqual(format_change_rate(25.0), "25.0%")


if __name__ == "__main__":
    unittest.main()
