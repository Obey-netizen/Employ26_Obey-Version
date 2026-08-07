"""技能需求分析页 API 响应的 Pydantic 模型。

复用 schemas/overview.py 的 DistributionItem（label/value）；长表新增 MajorBreakdownItem
（大类 × 系列，图3 类别 / 图8 维度共用）与 CityBreakdownItem（城市 × 硬技能类别，图4）。
"""

from __future__ import annotations

from pydantic import BaseModel

from schemas.overview import DistributionItem


class MajorBreakdownItem(BaseModel):
    """职业大类 × 技能系列 长表一行（图3 类别 / 图8 维度共用）。"""

    major: str
    series: str  # 硬技能类别(图3) 或 软技能维度(图8) 的中文名
    value: int


class CityBreakdownItem(BaseModel):
    """城市 × 硬技能类别 长表一行（图4）。"""

    city: str
    series: str  # 硬技能类别中文名
    value: int


class SkillsDistributionsResponse(BaseModel):
    """技能需求分析 9 张图组合响应（字段与 skills_sql.fetch_distributions 键对应）。"""

    hard_top: list[DistributionItem]          # 图1
    hard_category: list[DistributionItem]     # 图2
    hard_by_major: list[MajorBreakdownItem]   # 图3（长表）
    hard_by_city: list[CityBreakdownItem]     # 图4（长表）
    hard_count_hist: list[DistributionItem]   # 图5（有序，含可选「10+」）
    soft_top: list[DistributionItem]          # 图6
    soft_dimension: list[DistributionItem]    # 图7
    soft_by_major: list[MajorBreakdownItem]   # 图8（长表）
    soft_count_hist: list[DistributionItem]   # 图9（有序，含可选「10+」）
    total_samples: int                        # 校验集样本总数（页头文案）
