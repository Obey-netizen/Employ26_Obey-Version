"""趋势变化分析页路由。"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query

from db import fetch_rows
from schemas.trends import TrendsResponse
from service_trends import TrendsService

router = APIRouter(prefix="/api/trends", tags=["trends"])


def get_service() -> TrendsService:
    raise RuntimeError("TrendsService 未注入")


@router.get("/periods")
def get_periods(granularity: str = Query(default="year", pattern="^(year|quarter|month)$")):
    tbl = {
        "year": "mv_dash_trend_major_yearly",
        "quarter": "mv_dash_trend_major_quarterly",
        "month": "mv_dash_trend_major_monthly",
    }[granularity]
    rows = fetch_rows(f"SELECT DISTINCT period FROM {tbl} ORDER BY period")
    return {"periods": [r["period"] for r in rows]}


@router.get("/data", response_model=TrendsResponse)
def get_trends(
    granularity: str = Query(default="year", pattern="^(year|quarter|month)$"),
    growth_mode: str = Query(default="year", pattern="^(year|half)$"),
    start: str | None = Query(default=None),
    end: str | None = Query(default=None),
    service: TrendsService = Depends(get_service),
) -> TrendsResponse:
    return service.get_trends(granularity=granularity, growth_mode=growth_mode, start=start, end=end)
