"""趋势变化分析页 API 响应模型。"""

from __future__ import annotations

from pydantic import BaseModel


class TrendPoint(BaseModel):
    period: str
    label: str
    value: int


class GrowthItem(BaseModel):
    label: str
    prev: int
    curr: int
    growth_pct: float | None


class TrendSummary(BaseModel):
    years_label: str = ""
    period_count: int = 0
    growth_up: int = 0
    growth_down: int = 0
    growth_median: float = 0.0
    comparison: str = "year"


class TrendsResponse(BaseModel):
    major_trend: list[TrendPoint]
    edu_trend: list[TrendPoint]
    occ_trend: list[TrendPoint]
    major_growth: list[GrowthItem]
    occ_growth: list[GrowthItem]
    summary: TrendSummary
