"""数据字典页响应模型。"""

from __future__ import annotations

from pydantic import BaseModel


class MetricEntry(BaseModel):
    """单个指标/字段的口径说明。"""

    key: str
    name: str
    definition: str
    source: str
    notes: str | None = None


class MetricGroup(BaseModel):
    """某一页面的指标分组。"""

    page: str
    metrics: list[MetricEntry]


class ColumnEntry(BaseModel):
    """表字段条目。"""

    name: str
    data_type: str
    is_nullable: str
    description: str | None = None


class TableEntry(BaseModel):
    """数据库表条目。"""

    schema: str
    table: str
    description: str
    approx_rows: int | None
    columns: list[ColumnEntry]


class DictionaryResponse(BaseModel):
    """数据字典页完整响应。"""

    metric_groups: list[MetricGroup]
    tables: list[TableEntry]
