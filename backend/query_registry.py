"""Audited public capability registry and immutable server-only query plans."""

from __future__ import annotations

from dataclasses import dataclass
from types import MappingProxyType
from typing import Mapping

from query_contracts import DashboardQueryRequest
from research_registry import METRICS, QUERY_SPECS, VARIABLES, QuerySpec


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
    registry_query: str
    observation: str
    group_by: str
    metric_label: str
    metric_unit: str
    source_view: str
    label_column: str
    group_column: str | None
    value_column: str
    allowed_sorts: tuple[str, ...]
    sort_sql: Mapping[str, str]
    allowed_charts: tuple[str, ...]
    filter_bindings: Mapping[str, FilterBinding]


@dataclass(frozen=True)
class _CapabilityDefinition:
    board_id: str
    metric_id: str
    registry_query: str
    title: str
    description: str


_BOARD_TITLES = MappingProxyType(
    {
        "jobs": "招聘数据",
        "occupations": "职业匹配",
        "skills": "技能需求",
        "major": "专业需求",
        "annotations": "标注分析",
        "trends": "趋势变化",
        "detail": "数据明细",
        "dictionary": "数据字典",
    }
)

_SPEC_INDEX = {spec.id: spec for spec in QUERY_SPECS}

_AUDITED_CAPABILITIES: tuple[_CapabilityDefinition, ...] = (
    _CapabilityDefinition(
        "jobs",
        "jobs_records_by_month",
        "records-by-month",
        "月份原始招聘信息记录数",
        "固定登记的月度招聘信息记录聚合；不接受额外周期或筛选参数。",
    ),
    _CapabilityDefinition(
        "jobs",
        "jobs_records_by_platform",
        "records-by-platform",
        "平台原始招聘信息记录数",
        "固定登记的平台招聘信息记录聚合；不接受平台筛选扩展。",
    ),
    _CapabilityDefinition(
        "jobs",
        "jobs_records_by_standard_city_top",
        "records-by-standard-city-top",
        "城市 Top N 原始招聘信息记录数",
        "固定登记的 Top N 城市聚合；不是完整 21 城覆盖，也不开放地图。",
    ),
    _CapabilityDefinition(
        "occupations",
        "occupations_matched_records_by_occupation",
        "matched-records-by-occupation",
        "职业大类职业匹配招聘信息记录数",
        "固定登记的职业匹配子集聚合；不开放任意职业筛选。",
    ),
    _CapabilityDefinition(
        "occupations",
        "occupations_occupation_by_platform",
        "occupation-by-platform",
        "平台×职业大类",
        "固定登记的平台×职业大类组合；平台维度只按已登记组合返回。",
    ),
    _CapabilityDefinition(
        "skills",
        "skills_records_by_hard_skill_top",
        "skill-records-by-hard-skill-top",
        "硬技能 Top N 关联条次",
        "固定登记的硬技能 Top N 条次聚合；不能解释为招聘信息记录总数。",
    ),
    _CapabilityDefinition(
        "skills",
        "skills_records_by_soft_dimension",
        "skill-records-by-soft-dimension",
        "软技能维度关联条次",
        "固定登记的软技能维度条次聚合；不开放额外筛选。",
    ),
    _CapabilityDefinition(
        "skills",
        "skills_hard_skill_category_by_occupation",
        "hard-skill-category-by-occupation",
        "职业×硬技能类别",
        "固定登记的职业×硬技能类别组合；不开放样本回溯。",
    ),
    _CapabilityDefinition(
        "skills",
        "skills_hard_skill_category_by_standard_city",
        "hard-skill-category-by-standard-city",
        "城市×硬技能类别",
        "固定登记的城市×硬技能类别组合；仅 Top N 城市局部覆盖。",
    ),
    _CapabilityDefinition(
        "major",
        "major_associations_by_major_name_top",
        "major-associations-by-major-name-top",
        "专业名称 Top N 关联条次",
        "固定登记的专业名称 Top N 条次聚合；不开放任意专业筛选。",
    ),
    _CapabilityDefinition(
        "major",
        "major_associations_by_month",
        "major-associations-by-month",
        "月份×专业名称关联条次",
        "固定登记的月份×专业名称组合；仅按既有月度登记返回。",
    ),
    _CapabilityDefinition(
        "trends",
        "trends_records_by_month",
        "records-by-month",
        "月度原始招聘信息记录趋势",
        "固定登记的月度趋势组合；不开放任意周期和增长参数。",
    ),
)


def _label_and_group_columns(spec: QuerySpec) -> tuple[str, str | None]:
    if spec.row_mode == "label_value":
        return spec.source_columns[0], None
    if spec.row_mode == "group_label_value":
        return spec.source_columns[1], spec.source_columns[0]
    if spec.row_mode == "label_group_value":
        return spec.source_columns[0], spec.source_columns[1]
    raise UnsupportedCapability(f"未登记的公开行模式：{spec.row_mode}")


def _sort_mode(spec: QuerySpec) -> tuple[str, str]:
    if spec.observation == "publish_month":
        return "period", spec.order_by
    return "value", spec.order_by


def _build_plan(capability: _CapabilityDefinition) -> QueryPlan:
    spec = _SPEC_INDEX[capability.registry_query]
    metric = METRICS[spec.metric]
    label_column, group_column = _label_and_group_columns(spec)
    sort_key, order_sql = _sort_mode(spec)
    return QueryPlan(
        board_id=capability.board_id,
        metric_id=capability.metric_id,
        registry_query=spec.id,
        observation=spec.observation,
        group_by=spec.group_by,
        metric_label=metric.name,
        metric_unit=metric.unit,
        source_view=spec.source_view,
        label_column=label_column,
        group_column=group_column,
        value_column=spec.source_columns[-1],
        allowed_sorts=(sort_key,),
        sort_sql=MappingProxyType({sort_key: order_sql}),
        allowed_charts=("table",),
        filter_bindings=MappingProxyType({}),
    )


_PLANS: tuple[QueryPlan, ...] = tuple(_build_plan(item) for item in _AUDITED_CAPABILITIES)
_PLAN_INDEX: Mapping[tuple[str, str], QueryPlan] = MappingProxyType(
    {(plan.board_id, plan.metric_id): plan for plan in _PLANS}
)


def _capability_payload(plan: QueryPlan, definition: _CapabilityDefinition) -> dict[str, object]:
    observation = VARIABLES[plan.observation]
    group_by = VARIABLES[plan.group_by] if plan.group_by else None
    return {
        "metric_id": plan.metric_id,
        "registry_query": plan.registry_query,
        "title": definition.title,
        "description": definition.description,
        "metric_label": plan.metric_label,
        "metric_unit": plan.metric_unit,
        "observation": plan.observation,
        "observation_id": plan.observation,
        "observation_label": observation.name,
        "group_by": plan.group_by or None,
        "group_by_id": plan.group_by or None,
        "group_by_label": group_by.name if group_by is not None else None,
        "filters": [],
        "supported_sorts": list(plan.allowed_sorts),
        "supported_charts": list(plan.allowed_charts),
        "period_supported": False,
    }


def public_capability_payload(board_id: str) -> dict[str, object]:
    if board_id not in _BOARD_TITLES:
        raise UnsupportedCapability(f"未登记的数据板块：{board_id}")
    capabilities = [
        _capability_payload(plan, definition)
        for definition in _AUDITED_CAPABILITIES
        for plan in (_PLAN_INDEX[(definition.board_id, definition.metric_id)],)
        if definition.board_id == board_id
    ]
    return {
        "board_id": board_id,
        "title": _BOARD_TITLES[board_id],
        "capabilities": capabilities,
    }


def public_capability_catalog() -> list[dict[str, object]]:
    """Return the fixed eight-board catalog without exposing server-only plans."""

    return [public_capability_payload(board_id) for board_id in _BOARD_TITLES]


def validate_request_against_plan(plan: QueryPlan, request: DashboardQueryRequest) -> None:
    if request.board_id != plan.board_id or request.metric_id != plan.metric_id:
        raise UnsupportedCapability("当前请求与已解析能力计划不一致")
    request_group_by = request.group_by or ""
    if request_group_by != plan.group_by:
        raise UnsupportedCapability("当前请求与已解析能力计划不一致")
    if request.period is not None:
        raise UnsupportedCapability("当前已核查能力不支持时间范围参数")
    if request.filters:
        raise UnsupportedCapability("当前已核查能力不支持筛选参数")
    if request.sort not in plan.allowed_sorts:
        raise UnsupportedCapability(f"当前组合不支持排序：{request.sort}")
    unsupported_charts = sorted(set(request.chart_selection).difference(plan.allowed_charts))
    if unsupported_charts:
        raise UnsupportedCapability(
            "当前组合不支持以下图表：" + ", ".join(unsupported_charts)
        )


def resolve_plan(request: DashboardQueryRequest) -> QueryPlan:
    plan = _PLAN_INDEX.get((request.board_id, request.metric_id))
    if plan is None:
        raise UnsupportedCapability(
            f"当前未登记组合：{request.board_id}/{request.metric_id}"
        )
    validate_request_against_plan(plan, request)
    return plan
