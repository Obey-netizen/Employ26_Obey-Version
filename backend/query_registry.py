"""Audited public capability registry and server-only query planning."""

from __future__ import annotations

from dataclasses import dataclass

from query_contracts import DashboardQueryRequest


class UnsupportedCapability(ValueError):
    """The requested board/metric/filter/sort is not in the audited allowlist."""


@dataclass(frozen=True)
class FilterBinding:
    field: str
    label: str
    param_key: str
    sql_clause: str


@dataclass(frozen=True)
class QueryPlan:
    board_id: str
    metric_id: str
    group_by: str
    metric_label: str
    metric_unit: str
    source_view: str
    label_column: str
    value_column: str
    allowed_sorts: tuple[str, ...]
    sort_sql: dict[str, str]
    allowed_charts: tuple[str, ...]
    filter_bindings: dict[str, FilterBinding]


_PLAN_INDEX: dict[tuple[str, str, str], QueryPlan] = {
    (
        "jobs",
        "recruitment_record_count",
        "work_city",
    ): QueryPlan(
        board_id="jobs",
        metric_id="recruitment_record_count",
        group_by="work_city",
        metric_label="原始招聘信息记录数",
        metric_unit="条",
        source_view="public.mv_dash_city_top",
        label_column="label",
        value_column="value",
        allowed_sorts=("value", "-value", "label", "-label"),
        sort_sql={
            "value": "value DESC, label ASC",
            "-value": "value ASC, label ASC",
            "label": "label ASC",
            "-label": "label DESC",
        },
        allowed_charts=("table", "bar", "map"),
        filter_bindings={
            "city": FilterBinding(
                field="city",
                label="城市",
                param_key="cities",
                sql_clause="label = ANY(:cities)",
            )
        },
    ),
    (
        "jobs",
        "recruitment_record_count",
        "source_platform",
    ): QueryPlan(
        board_id="jobs",
        metric_id="recruitment_record_count",
        group_by="source_platform",
        metric_label="原始招聘信息记录数",
        metric_unit="条",
        source_view="public.mv_dash_platform_dist",
        label_column="label",
        value_column="value",
        allowed_sorts=("value", "-value", "label", "-label"),
        sort_sql={
            "value": "value DESC, label ASC",
            "-value": "value ASC, label ASC",
            "label": "label ASC",
            "-label": "label DESC",
        },
        allowed_charts=("table", "bar"),
        filter_bindings={},
    ),
    (
        "jobs",
        "recruitment_record_count",
        "publish_month",
    ): QueryPlan(
        board_id="jobs",
        metric_id="recruitment_record_count",
        group_by="publish_month",
        metric_label="原始招聘信息记录数",
        metric_unit="条",
        source_view="public.mv_dash_trends",
        label_column="month",
        value_column="value",
        allowed_sorts=("period", "-period", "value", "-value"),
        sort_sql={
            "period": "label ASC",
            "-period": "label DESC",
            "value": "value DESC, label ASC",
            "-value": "value ASC, label ASC",
        },
        allowed_charts=("table", "line"),
        filter_bindings={},
    ),
}

_PUBLIC_CAPABILITIES: dict[str, dict[str, object]] = {
    "jobs": {
        "board_id": "jobs",
        "title": "招聘数据",
        "help_text": "当前仅公开经核查的固定招聘聚合能力；不接受公司名称等未核验字段。",
        "metrics": [
            {
                "id": "recruitment_record_count",
                "label": "原始招聘信息记录数",
                "unit": "条",
            }
        ],
        "group_by": [
            {
                "id": "work_city",
                "label": "城市 Top N 原始招聘信息记录数",
                "description": "仅提供经核查的 Top N 城市聚合，不代表完整 21 城覆盖。",
            },
            {
                "id": "source_platform",
                "label": "平台原始招聘信息记录数",
                "description": "固定平台聚合视图，不接受任意平台字段扩展。",
            },
            {
                "id": "publish_month",
                "label": "月份原始招聘信息记录数",
                "description": "固定月度聚合组合；完整月边界仍需单独核查。",
            },
        ],
        "filters": [
            {
                "field": "city",
                "label": "城市",
                "description": "值始终走参数绑定；公司名称等未核验字段不会公开。",
            }
        ],
        "sorts": ["value", "-value", "label", "-label", "period", "-period"],
        "chart_selection": ["table", "bar", "line", "map"],
        "table_columns": [
            {"key": "label", "label": "标签"},
            {"key": "value", "label": "原始招聘信息记录数"},
        ],
    }
}


def public_capability_payload(board_id: str) -> dict[str, object]:
    payload = _PUBLIC_CAPABILITIES.get(board_id)
    if payload is None:
        raise UnsupportedCapability(f"未登记的数据板块：{board_id}")
    return payload


def resolve_plan(request: DashboardQueryRequest) -> QueryPlan:
    group_by = request.group_by or ""
    plan = _PLAN_INDEX.get((request.board_id, request.metric_id, group_by))
    if plan is None:
        raise UnsupportedCapability(
            f"当前未登记组合：{request.board_id}/{request.metric_id}/{group_by or 'no-group'}"
        )

    if request.sort not in plan.allowed_sorts:
        raise UnsupportedCapability(f"当前组合不支持排序：{request.sort}")

    requested_filter_fields = {item.field for item in request.filters}
    unsupported_fields = sorted(requested_filter_fields.difference(plan.filter_bindings))
    if unsupported_fields:
        raise UnsupportedCapability(
            "当前组合不支持以下筛选字段：" + ", ".join(unsupported_fields)
        )

    unsupported_charts = sorted(set(request.chart_selection).difference(plan.allowed_charts))
    if unsupported_charts:
        raise UnsupportedCapability(
            "当前组合不支持以下图表：" + ", ".join(unsupported_charts)
        )

    return plan
