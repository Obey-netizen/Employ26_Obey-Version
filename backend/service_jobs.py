"""招聘数据分析页服务层。

镜像 service.py 的 OverviewService：用 TTLCache 缓存查询结果，把口径层
（queries.jobs_sql）返回的扁平 dict 映射为 Pydantic 响应模型。
缓存 key 对筛选组合敏感，保证不同筛选互不串扰。
"""

from __future__ import annotations

import logging
from typing import Any

from cache import TTLCache
from queries import jobs_sql
from schemas.jobs import (
    FilterOptionsResponse,
    JobsDistributionsResponse,
    JobsTrendsResponse,
)

logger = logging.getLogger(__name__)

_FILTER_FIELDS = (
    "platform", "city", "start", "end", "education", "experience", "industry",
)
_OPTIONS_KEY = "jobs:filter-options"


def _cache_key(prefix: str, filters: dict[str, Any]) -> str:
    """按非空筛选项（排序）构造稳定缓存 key；全空时退化为 prefix 本身。"""
    parts = [f"{k}={filters[k]}" for k in sorted(filters) if filters.get(k)]
    return prefix if not parts else f"{prefix}:" + ",".join(parts)


class JobsService:
    """招聘分析数据服务，缓存包裹只读聚合查询。"""

    def __init__(self, cache: TTLCache) -> None:
        """注入共享 TTLCache（与总览服务复用同一实例）。"""
        self._cache = cache

    def get_distributions(self, filters: dict[str, Any]) -> JobsDistributionsResponse:
        """返回带筛选的 6 组分布与总数（缓存感知筛选组合）。"""
        clean = {k: filters.get(k) for k in _FILTER_FIELDS}
        key = _cache_key("jobs:dist", clean)
        data = self._cache.get_or_set(key, lambda: jobs_sql.fetch_distributions(clean))
        return JobsDistributionsResponse(**data)

    def get_trends(self, filters: dict[str, Any]) -> JobsTrendsResponse:
        """返回带筛选的按月趋势。"""
        clean = {k: filters.get(k) for k in _FILTER_FIELDS}
        key = _cache_key("jobs:trends", clean)
        data = self._cache.get_or_set(key, lambda: jobs_sql.fetch_trends(clean))
        return JobsTrendsResponse(**data)

    def get_filter_options(self) -> FilterOptionsResponse:
        """返回筛选下拉选项（固定 key，重缓存）。"""
        data = self._cache.get_or_set(_OPTIONS_KEY, jobs_sql.fetch_filter_options)
        return FilterOptionsResponse(**data)

    def prewarm(self) -> int:
        """预热无筛选态分布/趋势与选项，返回成功预热的条目数。"""
        empty: dict[str, Any] = {k: None for k in _FILTER_FIELDS}
        count = 0
        for label, producer in (
            ("distributions", lambda: self.get_distributions(empty)),
            ("trends", lambda: self.get_trends(empty)),
            ("filter-options", self.get_filter_options),
        ):
            try:
                producer()
                count += 1
            except Exception as exc:  # noqa: BLE001
                logger.warning("jobs 预热 %s 失败: %s", label, exc)
        return count
