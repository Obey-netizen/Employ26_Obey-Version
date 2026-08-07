"""职业匹配分析页业务服务：串联 7 条聚合 SQL 与进程内缓存。

页面静态、无入参，单一组合查询，缓存键固定 occupations:dist。镜像 OverviewService
的薄包装：缓存缺失时调用 occupations_sql.fetch_distributions 并组装为响应模型。
"""

from __future__ import annotations

from cache import TTLCache
from queries import occupations_sql
from schemas.occupations import (
    OccupationsDistributionsResponse,
    PlatformStructureItem,
)
from schemas.overview import DistributionItem

_DISTRIBUTIONS_KEY = "occupations:dist"

# 5 个统一 label/value 分布键（其余 score_hist 同为 label/value，platform_structure 为长表）
_DISTRIBUTION_KEYS = ("major", "medium_top", "minor_top", "detail_top", "match_rate")


class OccupationsService:
    """职业匹配分析页聚合服务。

    通过 TTL 缓存包裹组合查询，并提供启动预热。
    """

    def __init__(self, cache: TTLCache) -> None:
        """初始化服务。

        Args:
            cache: 进程内 TTL 缓存实例（与其余服务共享）。
        """
        self._cache = cache

    def get_distributions(self) -> OccupationsDistributionsResponse:
        """返回 7 张图数据（命中缓存或现算）。

        Returns:
            OccupationsDistributionsResponse: 校验后的组合响应。
        """
        data = self._cache.get_or_set(
            _DISTRIBUTIONS_KEY, occupations_sql.fetch_distributions
        )
        kwargs = {
            key: [DistributionItem(**item) for item in data[key]]
            for key in _DISTRIBUTION_KEYS
        }
        kwargs["score_hist"] = [DistributionItem(**item) for item in data["score_hist"]]
        kwargs["platform_structure"] = [
            PlatformStructureItem(**item) for item in data["platform_structure"]
        ]
        return OccupationsDistributionsResponse(**kwargs)

    def prewarm(self) -> None:
        """预热组合查询缓存，供启动 lifespan 调用。

        触发一次全表聚合并写入缓存，使用户首次访问恒命中热缓存；
        异常由 app.py lifespan 的逐服务 try/except 兜底，不在此吞掉。
        """
        self.get_distributions()
