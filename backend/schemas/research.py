"""确定性研究查询、证据、质量和样本回溯响应模型。"""

from __future__ import annotations

import secrets
from typing import Literal

from pydantic import BaseModel, Field


QualityLayer = Literal["verified", "high-confidence", "exploratory", "unmatched"]


class ResearchQueryContext(BaseModel):
    date_range: str = ""
    platforms: list[str] = Field(default_factory=list)
    quality_layers: list[QualityLayer] = Field(default_factory=list)
    filters: list[str] = Field(default_factory=list)
    comparison: str = ""


class ResearchQueryRequest(BaseModel):
    metric: str
    observation: str
    group_by: str = ""
    context: ResearchQueryContext = Field(default_factory=ResearchQueryContext)


class ResearchMetric(BaseModel):
    id: str
    name: str
    unit: str
    definition: str
    additive: bool


class ResearchPoint(BaseModel):
    id: str
    label: str
    group: str | None
    value: int
    dimensions: dict[str, str]
    raw_city_labels: list[str]
    city_code: str | None
    sample_supported: bool


class ResearchEvidence(BaseModel):
    id: str
    registry_query: str
    city_mapping_version: str | None
    executed_at: str


class CityMappingQuality(BaseModel):
    version: str
    source_rows_mapped: int
    source_rows_unmapped: int
    value_mapped: int
    value_unmapped: int


class ResearchQuality(BaseModel):
    denominator: int
    denominator_label: str
    returned_value: int
    residual_or_not_returned: int | None
    completeness: str
    population: str
    quality_filter_applied: bool
    requested_quality_layers: list[str]
    city_mapping: CityMappingQuality | None
    limitations: list[str]


class ResearchQueryResponse(BaseModel):
    query_id: str
    metric: ResearchMetric
    observation: str
    group_by: str | None
    points: list[ResearchPoint]
    evidence: ResearchEvidence
    quality: ResearchQuality


class ResearchSampleRequest(BaseModel):
    query: ResearchQueryRequest
    point_id: str
    limit: int = Field(default=8, ge=1, le=20)


class ResearchSampleRow(BaseModel):
    recruitment_record_id: str
    source_platform: str | None
    work_city: str | None
    job_title: str | None
    publish_date: str | None


class ResearchSampleResponse(BaseModel):
    evidence_id: str
    point_id: str
    rows: list[ResearchSampleRow]
    limit: int
    note: str


_PUBLIC_RESEARCH_ERROR_MESSAGES = {
    "unsupported_research_query": "当前请求的研究组合未登记为公开只读能力。",
    "sample_trace_unavailable": "该查询的招聘信息样本当前不可用。",
}


def build_public_research_error(code: str) -> dict[str, str | bool]:
    return {
        "code": code,
        "message": _PUBLIC_RESEARCH_ERROR_MESSAGES.get(code, "研究查询当前不可用。"),
        "correlation_id": "cor-" + secrets.token_hex(8),
        "retryable": False,
    }
