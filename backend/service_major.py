"""专业需求分析页业务服务：串联 SQL 查询与进程内缓存。"""

from __future__ import annotations

from cache import TTLCache
from queries import major_sql
from schemas.major import (
    CityDisciplineItem,
    EducationDisciplineItem,
    MajorDistributionsResponse,
    MajorMetricsResponse,
    PlatformDisciplineItem,
)
from schemas.overview import DistributionItem

_METRICS_KEY = "major:metrics"
_DISTRIBUTIONS_KEY = "major:distributions"


class MajorService:
    """专业分析聚合服务。"""

    def __init__(self, cache: TTLCache) -> None:
        """初始化服务。

        Args:
            cache: 进程内 TTL 缓存实例。
        """
        self._cache = cache

    def get_metrics(self) -> MajorMetricsResponse:
        """返回 4 个 KPI（命中缓存或现算）。

        Returns:
            MajorMetricsResponse: 校验后的指标响应。
        """
        data = self._cache.get_or_set(_METRICS_KEY, major_sql.fetch_metrics)
        return MajorMetricsResponse(**data)

    def get_distributions(self) -> MajorDistributionsResponse:
        """返回 6 组分布（命中缓存或现算）。

        Returns:
            MajorDistributionsResponse: 校验后的分布响应。
        """
        data = self._cache.get_or_set(
            _DISTRIBUTIONS_KEY, major_sql.fetch_distributions
        )
        return MajorDistributionsResponse(
            discipline=[
                DistributionItem(label=r["label"], value=int(r["value"]))
                for r in data["discipline"]
            ],
            category_top15=[
                DistributionItem(label=r["label"], value=int(r["value"]))
                for r in data["category_top15"]
            ],
            major_top15=[
                DistributionItem(label=r["label"], value=int(r["value"]))
                for r in data["major_top15"]
            ],
            platform=[
                PlatformDisciplineItem(
                    platform=r["platform"],
                    discipline=r["discipline"],
                    value=int(r["value"]),
                )
                for r in data["platform"]
            ],
            education=[
                EducationDisciplineItem(
                    discipline=r["discipline"],
                    education=r["education"],
                    value=int(r["value"]),
                )
                for r in data["education"]
            ],
            city=[
                CityDisciplineItem(
                    discipline=r["discipline"],
                    label=r["label"],
                    value=int(r["value"]),
                )
                for r in data["city"]
            ],
        )

    def prewarm(self) -> None:
        """预热缓存，供启动 lifespan 调用。"""
        self.get_metrics()
        self.get_distributions()
