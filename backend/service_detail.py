"""数据明细查询页服务层。

镜像 service_jobs.py 的缓存模式：records 按筛选+关键词+排序+分页结构化身份缓存；
filter-options 固定 key 重缓存；单条详情按 rid 点查；export 走独立导出缓存/并发配额。
"""

from __future__ import annotations

import logging
from typing import Any

from cache import TTLCache
from queries import detail_sql, jobs_sql
from schemas.detail import DetailRecord, DetailRecordsResponse
from schemas.jobs import FilterOptionsResponse

logger = logging.getLogger(__name__)

_FILTER_FIELDS = (
    "platform", "city", "start", "end", "education", "experience", "industry",
)
_OPTIONS_KEY = "detail:filter-options"
_EXPORT_KEY = "detail:export"


class DetailService:
    """数据明细查询服务，缓存包裹只读分页查询。"""

    def __init__(self, cache: TTLCache) -> None:
        """注入共享 TTLCache（与其余服务复用同一实例）。"""
        self._cache = cache

    def get_records(
        self,
        filters: dict[str, Any],
        keyword: str | None,
        sort: str | None,
        order: str | None,
        page: int,
        page_size: int,
    ) -> DetailRecordsResponse:
        """返回明细分页结果（缓存感知全部查询维度）。"""
        clean = {k: filters.get(k) for k in _FILTER_FIELDS}
        data = self._cache.get_or_set(
            "detail:records",
            lambda: detail_sql.fetch_records(page, page_size, sort, order, keyword, clean),
            namespace="detail",
            category="details",
            identity={
                "operation": "records",
                "filters": clean,
                "keyword": keyword,
                "sort": sort or detail_sql.DEFAULT_SORT,
                "order": order or "desc",
                "page": page,
                "page_size": page_size,
            },
        )
        return DetailRecordsResponse(**data)

    def get_record(self, rid: str) -> DetailRecord | None:
        """按 rid 点查单条全详情；不缓存。查无返回 None。"""
        data = detail_sql.fetch_record(rid)
        return None if data is None else DetailRecord(**data)

    def get_export_rows(
        self,
        filters: dict[str, Any],
        keyword: str | None,
        sort: str | None,
        order: str | None,
    ) -> list[dict[str, Any]]:
        """返回导出全集（封顶 5 万行）的扁平行；走导出工作负载与 7 天 TTL。"""
        clean = {k: filters.get(k) for k in _FILTER_FIELDS}
        return self._cache.get_or_set(
            _EXPORT_KEY,
            lambda: detail_sql.fetch_export_rows(sort, order, keyword, clean),
            namespace="detail",
            category="exports",
            workload="export",
            identity={
                "filters": clean,
                "keyword": keyword,
                "sort": sort or detail_sql.DEFAULT_SORT,
                "order": order or "desc",
                "result_shape": "export",
            },
        )

    def get_filter_options(self) -> FilterOptionsResponse:
        """复用 jobs_sql.fetch_filter_options（固定 key 重缓存）。"""
        data = self._cache.get_or_set(_OPTIONS_KEY, jobs_sql.fetch_filter_options)
        return FilterOptionsResponse(**data)

    def prewarm(self) -> int:
        """预热无筛选首页 records + filter-options，返回成功条目数。"""
        empty: dict[str, Any] = {k: None for k in _FILTER_FIELDS}
        count = 0
        for label, producer in (
            ("records", lambda: self.get_records(empty, None, None, None, 1, 50)),
            ("filter-options", self.get_filter_options),
        ):
            try:
                producer()
                count += 1
            except Exception as exc:  # noqa: BLE001
                logger.warning("detail 预热 %s 失败: %s", label, exc)
        return count
