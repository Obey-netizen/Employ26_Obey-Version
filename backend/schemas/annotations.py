"""标注分析页 API 响应的 Pydantic 模型。

复用 schemas/overview.py 的 DistributionItem（label/value）；长表新增 SourceBreakdownItem
（样本来源 × 指标，图4 分组柱）与 CohortChoiceItem（验证集/主样本集 × 候选选择，图5 堆叠柱）。
"""

from __future__ import annotations

from pydantic import BaseModel

from schemas.overview import DistributionItem


class SourceBreakdownItem(BaseModel):
    """样本来源 × 指标 长表一行（图4：任务数/标注数 分组柱）。"""

    source: str
    series: str  # '任务数' | '标注数'
    value: int


class CohortChoiceItem(BaseModel):
    """验证集/主样本集 × 候选选择 长表一行（图5：堆叠柱）。"""

    cohort: str  # '验证集' | '主样本集'
    series: str  # choice_code: A/B/C/D/E/NONE
    value: int


class AnnotationsDistributionsResponse(BaseModel):
    """标注分析 6 张图组合响应（字段与 annotations_sql.fetch_distributions 键对应）。"""

    choice_dist: list[DistributionItem]            # 图1
    annotator_dist: list[DistributionItem]         # 图2
    lead_time_hist: list[DistributionItem]         # 图3（有序桶）
    sample_source_dist: list[SourceBreakdownItem]  # 图4（长表，分组柱）
    validation_choice: list[CohortChoiceItem]      # 图5（长表，堆叠柱）
    task_coverage: list[DistributionItem]          # 图6（有序：无/单/多标注）
    total_tasks: int                               # 18,611（页头）
    total_annotations: int                         # 19,380（页头）
