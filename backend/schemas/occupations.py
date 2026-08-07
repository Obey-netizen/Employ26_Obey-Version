"""职业匹配分析页响应模型。

复用 schemas/overview.py 的 DistributionItem（label/value）作为各分布图项；
平台×大类结构对比是长表，单列 PlatformStructureItem，由前端透视成分组条。
"""

from __future__ import annotations

from pydantic import BaseModel

from schemas.overview import DistributionItem


class PlatformStructureItem(BaseModel):
    """平台×大类结构对比的单元格（长表一行）。

    Attributes:
        platform: 招聘平台来源（如 51job/Liepin/Zhilian）。
        major: 职业大类名称。
        value: 该平台该大类的成功匹配记录数。
    """

    platform: str
    major: str
    value: int


class OccupationsDistributionsResponse(BaseModel):
    """职业匹配分析页组合响应：7 张图一次返回。

    Attributes:
        major: 图1 职业大类分布。
        medium_top: 图2 职业中类分布（保留未知桶，Top15）。
        minor_top: 图3 职业小类分布（已剔除未知，Top15 已识别）。
        detail_top: 图4 职业细类 Top15。
        match_rate: 图5 匹配成功率（已匹配/未匹配，全量）。
        score_hist: 图6 Top1 分数直方（20 项区间标签，零填充有序）。
        platform_structure: 图7 平台×大类结构对比（长表）。
    """

    major: list[DistributionItem]
    medium_top: list[DistributionItem]
    minor_top: list[DistributionItem]
    detail_top: list[DistributionItem]
    match_rate: list[DistributionItem]
    score_hist: list[DistributionItem]
    platform_structure: list[PlatformStructureItem]
