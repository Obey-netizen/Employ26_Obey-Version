"""技能需求分析页业务服务：串联 9 条聚合 SQL 与进程内缓存。

页面静态、无入参，单一组合查询，缓存键固定 skills:dist。镜像 OccupationsService
的薄包装：缓存缺失时调用 skills_sql.fetch_distributions 并组装为响应模型。
"""

from __future__ import annotations

from typing import Any

from cache import TTLCache
from queries import skills_sql
from schemas.overview import DistributionItem
from schemas.skills import (
    CityBreakdownItem,
    MajorBreakdownItem,
    SkillsDistributionsResponse,
)

_DISTRIBUTIONS_KEY = "skills:dist"

# 6 个统一 label/value 键（4 简单分布 + 2 计数直方折叠后均为 label/value）
_DISTRIBUTION_KEYS = (
    "hard_top",
    "hard_category",
    "soft_top",
    "soft_dimension",
    "hard_count_hist",
    "soft_count_hist",
)


class SkillsService:
    """技能需求分析页聚合服务。

    通过 TTL 缓存包裹组合查询，并提供启动预热。
    """

    def __init__(self, cache: TTLCache) -> None:
        """初始化服务。

        Args:
            cache: 进程内 TTL 缓存实例（与其余服务共享）。
        """
        self._cache = cache

    def get_distributions(self) -> SkillsDistributionsResponse:
        """返回 9 张图数据（命中缓存或现算）。

        Returns:
            SkillsDistributionsResponse: 校验后的组合响应。
        """
        data = self._cache.get_or_set(
            _DISTRIBUTIONS_KEY, skills_sql.fetch_distributions
        )
        kwargs: dict[str, Any] = {
            key: [DistributionItem(**item) for item in data[key]]
            for key in _DISTRIBUTION_KEYS
        }
        for key in ("hard_by_major", "soft_by_major"):
            kwargs[key] = [MajorBreakdownItem(**item) for item in data[key]]
        kwargs["hard_by_city"] = [
            CityBreakdownItem(**item) for item in data["hard_by_city"]
        ]
        kwargs["total_samples"] = data["total_samples"]
        return SkillsDistributionsResponse(**kwargs)

    def prewarm(self) -> None:
        """预热组合查询缓存，供启动 lifespan 调用。

        触发一次校验集聚合 + 千万级表 join 并写入缓存，使用户首次访问恒命中热缓存；
        异常由 app.py lifespan 的逐服务 try/except 兜底，不在此吞掉。
        """
        self.get_distributions()
