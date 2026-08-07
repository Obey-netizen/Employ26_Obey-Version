"""标注分析页业务服务：串联 6 条聚合 SQL 与进程内缓存。

页面静态、无入参，单一组合查询，缓存键固定 annotations:dist。镜像 SkillsService
的薄包装：缓存缺失时调用 annotations_sql.fetch_distributions 并组装为响应模型。
"""

from __future__ import annotations

from typing import Any

from cache import TTLCache
from queries import annotations_sql
from schemas.annotations import (
    AnnotationsDistributionsResponse,
    CohortChoiceItem,
    SourceBreakdownItem,
)
from schemas.overview import DistributionItem

_DISTRIBUTIONS_KEY = "annotations:dist"

# 4 个统一 label/value 键（2 简单分布 + 2 有序桶）
_DISTRIBUTION_KEYS = (
    "choice_dist",
    "annotator_dist",
    "lead_time_hist",
    "task_coverage",
)


class AnnotationsService:
    """标注分析页聚合服务。

    通过 TTL 缓存包裹组合查询，并提供启动预热。
    """

    def __init__(self, cache: TTLCache) -> None:
        """初始化服务。

        Args:
            cache: 进程内 TTL 缓存实例（与其余服务共享）。
        """
        self._cache = cache

    def get_distributions(self) -> AnnotationsDistributionsResponse:
        """返回 6 张图数据（命中缓存或现算）。

        Returns:
            AnnotationsDistributionsResponse: 校验后的组合响应。
        """
        data = self._cache.get_or_set(
            _DISTRIBUTIONS_KEY, annotations_sql.fetch_distributions
        )
        kwargs: dict[str, Any] = {
            key: [DistributionItem(**item) for item in data[key]]
            for key in _DISTRIBUTION_KEYS
        }
        kwargs["sample_source_dist"] = [
            SourceBreakdownItem(**item) for item in data["sample_source_dist"]
        ]
        kwargs["validation_choice"] = [
            CohortChoiceItem(**item) for item in data["validation_choice"]
        ]
        kwargs["total_tasks"] = data["total_tasks"]
        kwargs["total_annotations"] = data["total_annotations"]
        return AnnotationsDistributionsResponse(**kwargs)

    def prewarm(self) -> None:
        """预热组合查询缓存，供启动 lifespan 调用。

        触发一次标注视图聚合并写入缓存，使用户首次访问恒命中热缓存；
        异常由 app.py lifespan 的逐服务 try/except 兜底，不在此吞掉。
        """
        self.get_distributions()
