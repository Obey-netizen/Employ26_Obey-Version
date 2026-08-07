"""招聘数据分析页响应模型。

复用 schemas.overview 的 DistributionItem / TrendPoint，保持与总览页字段命名一致。
"""

from __future__ import annotations

from pydantic import BaseModel

from schemas.overview import DistributionItem, TrendPoint


class JobsDistributionsResponse(BaseModel):
    """带筛选的 6 组分布 + 筛选结果总数。"""

    platform: list[DistributionItem]
    city_top: list[DistributionItem]
    education: list[DistributionItem]
    experience: list[DistributionItem]
    industry_top: list[DistributionItem]
    company_size: list[DistributionItem]
    total_filtered: int


class JobsTrendsResponse(BaseModel):
    """带筛选的按月招聘趋势。"""

    points: list[TrendPoint]
    total_filtered: int


class FilterOptionsResponse(BaseModel):
    """筛选下拉选项与日期边界。"""

    platforms: list[str]
    cities: list[str]
    educations: list[str]
    experiences: list[str]
    company_sizes: list[str]
    industries: list[str]
    date_min: str | None
    date_max: str | None
