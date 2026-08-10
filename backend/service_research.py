"""确定性研究注册表、聚合查询和样本回溯服务。"""

from __future__ import annotations

import json
from typing import Any

from cache import TTLCache
from city_mapping import CITY_MAPPING_VERSION, city_registry_payload
from queries import research_sql
from research_core import shape_research_result
from research_registry import registry_payload, resolve_query
from schemas.research import (
    ResearchQueryRequest,
    ResearchQueryResponse,
    ResearchSampleRequest,
    ResearchSampleResponse,
)


def _context_dict(request: ResearchQueryRequest) -> dict[str, Any]:
    return request.context.model_dump(mode="json")


def _query_cache_key(request: ResearchQueryRequest) -> str:
    canonical = json.dumps(request.model_dump(mode="json"), ensure_ascii=False, sort_keys=True)
    return "research:query:" + canonical


class ResearchQueryService:
    """只执行注册组合，并让聚合、证据和质量账本共享同一结果。"""

    def __init__(self, cache: TTLCache) -> None:
        self._cache = cache

    def get_registry(self) -> dict[str, Any]:
        return registry_payload(CITY_MAPPING_VERSION, city_registry_payload())

    def execute(self, request: ResearchQueryRequest) -> ResearchQueryResponse:
        spec = resolve_query(request.metric, request.observation, request.group_by)

        def produce() -> dict[str, Any]:
            rows, denominator = research_sql.fetch_registered_rows(spec)
            return shape_research_result(spec, rows, denominator, _context_dict(request))

        data = self._cache.get_or_set(_query_cache_key(request), produce)
        return ResearchQueryResponse(**data)

    def get_samples(self, request: ResearchSampleRequest) -> ResearchSampleResponse:
        result = self.execute(request.query)
        point = next((item for item in result.points if item.id == request.point_id), None)
        if point is None:
            raise ValueError("证据点不存在或不属于当前查询")
        if not point.sample_supported:
            raise ValueError("该派生变量尚未建立经过核验的样本回溯规则")
        spec = resolve_query(
            request.query.metric,
            request.query.observation,
            request.query.group_by,
        )
        rows = research_sql.fetch_point_samples(
            spec,
            point.model_dump(mode="python"),
            request.limit,
        )
        return ResearchSampleResponse(
            evidence_id=result.evidence.id,
            point_id=point.id,
            rows=rows,
            limit=request.limit,
            note="样本按当前证据点从招聘信息记录回溯，最多返回 20 条；不代表随机样本或总体分布。",
        )
