"""专业需求分析页 API 响应的 Pydantic 模型。"""

from __future__ import annotations

from pydantic import BaseModel

from schemas.overview import DistributionItem


class MajorMetricsResponse(BaseModel):
    """专业匹配 KPI（4 项）。"""

    total_matched: int
    discipline_count: int
    category_count: int
    unique_majors: int


class PlatformDisciplineItem(BaseModel):
    """平台 × 学科门类（图4 堆叠柱）。"""

    platform: str
    discipline: str
    value: int


class EducationDisciplineItem(BaseModel):
    """学科门类 × 学历要求（图5 分组柱）。"""

    discipline: str
    education: str
    value: int


class CityDisciplineItem(BaseModel):
    """学科门类 × 城市（图6 水平条，可按学科筛选）。"""

    discipline: str
    label: str  # 城市名
    value: int


class MajorDistributionsResponse(BaseModel):
    """专业分析 6 张图组合响应。"""

    discipline: list[DistributionItem]
    category_top15: list[DistributionItem]
    major_top15: list[DistributionItem]
    platform: list[PlatformDisciplineItem]
    education: list[EducationDisciplineItem]
    city: list[CityDisciplineItem]
