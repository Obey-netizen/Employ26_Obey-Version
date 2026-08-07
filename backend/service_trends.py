"""趋势变化分析业务服务。按粒度/比较维度缓存。"""

from __future__ import annotations

from cache import TTLCache
from queries import trends_sql
from schemas.trends import GrowthItem, TrendPoint, TrendSummary, TrendsResponse


class TrendsService:
    def __init__(self, cache: TTLCache) -> None:
        self._cache = cache

    def get_trends(self, granularity: str = "year", growth_mode: str = "year",
                    start: str | None = None, end: str | None = None) -> TrendsResponse:
        key = f"trends:{granularity}:{growth_mode}:{start}:{end}"
        data = self._cache.get_or_set(key, lambda: trends_sql.fetch_trends(granularity, growth_mode, start, end))

        def _points(k: str) -> list[TrendPoint]:
            return [TrendPoint(period=d["period"], label=d["label"], value=int(d["value"])) for d in data.get(k, [])]

        def _growth(k: str) -> list[GrowthItem]:
            return [GrowthItem(
                label=d["label"], prev=int(d["prev"]), curr=int(d["curr"]),
                growth_pct=float(d["growth_pct"]) if d.get("growth_pct") is not None else None,
            ) for d in data.get(k, [])]

        s = data.get("summary", {})
        return TrendsResponse(
            major_trend=_points("major_trend"),
            edu_trend=_points("edu_trend"),
            occ_trend=_points("occ_trend"),
            major_growth=_growth("major_growth"),
            occ_growth=_growth("occ_growth"),
            summary=TrendSummary(**s),
        )

    def prewarm(self) -> None:
        self.get_trends()
