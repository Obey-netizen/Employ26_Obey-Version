"""总览页业务服务：串联 SQL 查询与进程内缓存。"""

from __future__ import annotations

from cache import TTLCache
from queries import overview_sql
from schemas.overview import (
    DistributionItem,
    DistributionsResponse,
    MetricsResponse,
    TrendPoint,
    TrendsResponse,
)

_METRICS_KEY = "overview:metrics"
_TRENDS_KEY = "overview:trends"
_DISTRIBUTIONS_KEY = "overview:distributions"


class OverviewService:
    """总览页聚合服务。

    通过 TTL 缓存包裹三组聚合查询，并提供启动预热。
    """

    def __init__(self, cache: TTLCache) -> None:
        """初始化服务。

        Args:
            cache: 进程内 TTL 缓存实例。
        """
        self._cache = cache

    def get_metrics(self) -> MetricsResponse:
        """返回 8 个 KPI（命中缓存或现算）。

        Returns:
            MetricsResponse: 校验后的指标响应。
        """
        data = self._cache.get_or_set(_METRICS_KEY, overview_sql.fetch_metrics)
        return MetricsResponse(**data)

    def get_trends(self) -> TrendsResponse:
        """返回招聘趋势（命中缓存或现算）。

        Returns:
            TrendsResponse: 校验后的趋势响应。
        """
        rows = self._cache.get_or_set(_TRENDS_KEY, overview_sql.fetch_trends)
        return TrendsResponse(points=[TrendPoint(**r) for r in rows])

    def get_distributions(self) -> DistributionsResponse:
        """返回 5 组分布（命中缓存或现算）。

        Returns:
            DistributionsResponse: 校验后的分布响应。
        """
        data = self._cache.get_or_set(
            _DISTRIBUTIONS_KEY, overview_sql.fetch_distributions
        )
        return DistributionsResponse(
            **{
                key: [DistributionItem(**item) for item in items]
                for key, items in data.items()
            }
        )

    def prewarm(self) -> None:
        """预热三组聚合，供启动 lifespan 调用。"""
        self.get_metrics()
        self.get_trends()
        self.get_distributions()
