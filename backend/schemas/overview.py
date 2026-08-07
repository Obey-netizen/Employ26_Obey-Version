"""总览页 API 响应的 Pydantic 模型。"""

from __future__ import annotations

from pydantic import BaseModel


class MetricsResponse(BaseModel):
    """8 个 KPI 指标响应（字段与 overview_sql.METRIC_SQL 键一一对应）。"""

    total_jobs: int
    platform_count: int
    city_count: int
    job_title_count: int
    parsed_count: int
    # 技能抽取校验集样本数（round2 子集，非全量 V3 抽取；口径见 overview_sql.SQL_SKILL_COUNT）
    skill_count: int
    match_count: int
    annotation_task_count: int


class TrendPoint(BaseModel):
    """招聘趋势单点。"""

    month: str
    value: int


class TrendsResponse(BaseModel):
    """招聘趋势响应。"""

    points: list[TrendPoint]


class DistributionItem(BaseModel):
    """分布图单项。"""

    label: str
    value: int


class DistributionsResponse(BaseModel):
    """5 组分布响应（字段与 overview_sql.DISTRIBUTION_SQL 键一一对应）。"""

    platform: list[DistributionItem]
    city_top15: list[DistributionItem]
    occupation_major: list[DistributionItem]
    hard_skill_top15: list[DistributionItem]
    soft_skill_dimension: list[DistributionItem]
