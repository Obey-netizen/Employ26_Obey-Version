"""确定性研究指标、变量和物化视图组合注册表。

注册表是研究查询的唯一能力白名单。外部请求只能提交稳定 ID；实际表名、列名、
排序和覆盖范围全部来自本模块的常量，不能由用户输入覆盖。
"""

from __future__ import annotations

from dataclasses import asdict, dataclass

REGISTRY_VERSION = "research-registry-2026-08-11-v2"
ADAPTER_VERSION = "mv-dash-adapter-2026-08-11-v2"


@dataclass(frozen=True)
class MetricSpec:
    id: str
    name: str
    unit: str
    definition: str
    additive: bool


@dataclass(frozen=True)
class VariableSpec:
    id: str
    name: str
    group: str
    roles: tuple[str, ...]
    description: str
    recommended_metric: str


@dataclass(frozen=True)
class QuerySpec:
    id: str
    metric: str
    observation: str
    group_by: str
    source_view: str
    source_columns: tuple[str, ...]
    row_mode: str
    order_by: str
    completeness: str
    population: str
    sample_strategy: str
    city_dimension: str = ""


METRICS: dict[str, MetricSpec] = {
    "recruitment_record_count": MetricSpec(
        "recruitment_record_count",
        "原始招聘信息记录数",
        "条",
        "归一化招聘信息记录的计数；不等同真实岗位空缺、招聘人数或就业人数。",
        True,
    ),
    "matched_recruitment_record_count": MetricSpec(
        "matched_recruitment_record_count",
        "职业匹配招聘信息记录数",
        "条",
        "进入职业匹配派生结果的招聘信息记录计数，以全量招聘信息记录为质量分母。",
        True,
    ),
    "skill_tagged_record_count": MetricSpec(
        "skill_tagged_record_count",
        "技能标签关联记录数",
        "条次",
        "招聘信息记录与技能标签的关联计数；同一记录可关联多个技能，各类别不可相加为总记录数。",
        False,
    ),
    "major_match_association_count": MetricSpec(
        "major_match_association_count",
        "专业匹配关联条次",
        "条次",
        "招聘信息记录与本科专业匹配结果的关联计数；一条记录可以关联多个专业，不能跨专业相加为招聘信息记录总数。",
        False,
    ),
}

VARIABLES: dict[str, VariableSpec] = {
    "publish_month": VariableSpec(
        "publish_month", "发布时间（月）", "时间", ("observation", "comparison"),
        "按招聘信息发布时间的自然月聚合；当前完整月标记尚未建立。",
        "recruitment_record_count",
    ),
    "work_city": VariableSpec(
        "work_city", "广东地级市（标准化）", "地区", ("observation", "group", "filter"),
        "将原始 work_city 前缀确定性映射到广东 21 个地级市；未映射文本保留在质量分母。",
        "recruitment_record_count",
    ),
    "source_platform": VariableSpec(
        "source_platform", "来源平台", "平台", ("observation", "group", "comparison", "filter"),
        "招聘信息记录的来源平台，平台构成必须随研究结果展示。",
        "recruitment_record_count",
    ),
    "occupation_major": VariableSpec(
        "occupation_major", "职业大类", "职业", ("observation", "group", "filter"),
        "职业匹配派生结果中的职业大类；未匹配记录不得从质量分母静默消失。",
        "matched_recruitment_record_count",
    ),
    "hard_skill": VariableSpec(
        "hard_skill", "硬技能", "技能", ("observation", "group", "filter"),
        "技能抽取派生结果中的硬技能标签；标签之间不是互斥分组。",
        "skill_tagged_record_count",
    ),
    "hard_skill_category": VariableSpec(
        "hard_skill_category", "硬技能类别", "技能", ("observation", "group", "filter"),
        "硬技能标签的类别，如编程语言、框架、数据库和工具；类别来自技能抽取派生结果。",
        "skill_tagged_record_count",
    ),
    "soft_skill_dimension": VariableSpec(
        "soft_skill_dimension", "软技能维度", "技能", ("observation", "group", "filter"),
        "技能抽取派生结果中的软技能维度；质量受模型版本和评估口径约束。",
        "skill_tagged_record_count",
    ),
    "major_name": VariableSpec(
        "major_name", "专业名称", "专业", ("observation", "group", "filter"),
        "专业匹配派生结果中的本科专业名称；一条招聘信息记录可以关联多个专业。",
        "major_match_association_count",
    ),
}


def _query(
    id: str,
    metric: str,
    observation: str,
    group_by: str,
    source_view: str,
    source_columns: tuple[str, ...],
    row_mode: str,
    order_by: str,
    completeness: str,
    population: str,
    sample_strategy: str,
    city_dimension: str = "",
) -> QuerySpec:
    return QuerySpec(
        id, metric, observation, group_by, source_view, source_columns, row_mode,
        order_by, completeness, population, sample_strategy, city_dimension,
    )


QUERY_SPECS: tuple[QuerySpec, ...] = (
    _query("records-by-month", "recruitment_record_count", "publish_month", "",
           "public.mv_dash_trends", ("month", "value"), "label_value", "month",
           "full_view", "all_records", "bounded_detail"),
    _query("records-by-platform", "recruitment_record_count", "source_platform", "",
           "public.mv_dash_platform_dist", ("label", "value"), "label_value", "value DESC",
           "full_view", "all_records", "bounded_detail"),
    _query("records-by-standard-city-top", "recruitment_record_count", "work_city", "",
           "public.mv_dash_city_top", ("label", "value"), "label_value", "value DESC",
           "top_n_partial", "all_records", "bounded_detail", "observation"),
    _query("matched-records-by-occupation", "matched_recruitment_record_count", "occupation_major", "",
           "public.mv_dash_occ_major", ("label", "value"), "label_value", "value DESC",
           "matched_subset", "occupation_matched", "bounded_detail"),
    _query("skill-records-by-hard-skill-top", "skill_tagged_record_count", "hard_skill", "",
           "public.mv_dash_hard_top", ("label", "value"), "label_value", "value DESC",
           "top_n_partial", "skill_processed", "unavailable"),
    _query("skill-records-by-soft-dimension", "skill_tagged_record_count", "soft_skill_dimension", "",
           "public.mv_dash_soft_dimension", ("label", "value"), "label_value", "value DESC",
           "processed_subset", "skill_processed", "unavailable"),
    _query("major-associations-by-major-name-top", "major_match_association_count", "major_name", "",
           "public.mv_dash_major_name", ("label", "value"), "label_value", "value DESC",
           "top_n_partial", "major_matched", "unavailable"),
    _query("hard-skill-category-by-occupation", "skill_tagged_record_count", "hard_skill_category", "occupation_major",
           "public.mv_dash_hard_by_major", ("major", "series", "value"), "group_label_value",
           "major, value DESC", "processed_subset", "skill_processed", "unavailable"),
    _query("soft-dimension-by-occupation", "skill_tagged_record_count", "soft_skill_dimension", "occupation_major",
           "public.mv_dash_soft_by_major", ("major", "series", "value"), "group_label_value",
           "major, value DESC", "processed_subset", "skill_processed", "unavailable"),
    _query("occupation-by-platform", "matched_recruitment_record_count", "occupation_major", "source_platform",
           "public.mv_dash_occ_platform", ("platform", "major", "value"), "group_label_value",
           "platform, value DESC", "matched_subset", "occupation_matched", "bounded_detail"),
    _query("major-associations-by-month", "major_match_association_count", "publish_month", "major_name",
           "public.mv_dash_trend_major_monthly", ("period", "label", "value"), "label_group_value",
           "period, label", "matched_subset", "major_matched", "unavailable"),
    _query("hard-skill-category-by-standard-city", "skill_tagged_record_count", "hard_skill_category", "work_city",
           "public.mv_dash_hard_by_city", ("city", "series", "value"), "group_label_value",
           "city, value DESC", "top_n_partial", "skill_processed", "unavailable", "group"),
)

_QUERY_INDEX = {
    (spec.metric, spec.observation, spec.group_by): spec for spec in QUERY_SPECS
}
_LEGACY_METRIC_ALIASES = {
    "原始招聘信息记录数": "recruitment_record_count",
    "major_matched_record_count": "major_match_association_count",
}


class UnsupportedResearchQuery(ValueError):
    """请求不在确定性物化视图白名单内。"""


def normalize_metric_id(metric: str) -> str:
    return _LEGACY_METRIC_ALIASES.get(metric, metric)


def resolve_query(metric: str, observation: str, group_by: str = "") -> QuerySpec:
    metric_id = normalize_metric_id(metric)
    if metric_id not in METRICS:
        raise UnsupportedResearchQuery(f"未知指标：{metric}")
    if observation not in VARIABLES:
        raise UnsupportedResearchQuery(f"未知观察变量：{observation or '未选择'}")
    if group_by and group_by not in VARIABLES:
        raise UnsupportedResearchQuery(f"未知分组变量：{group_by}")
    spec = _QUERY_INDEX.get((metric_id, observation, group_by or ""))
    if spec is None:
        group_text = f" × {VARIABLES[group_by].name}" if group_by else ""
        recommended = VARIABLES[observation].recommended_metric
        reason = (
            f"当前已登记的只读聚合视图尚不支持“{VARIABLES[observation].name}{group_text}”"
            f"与指标“{METRICS[metric_id].name}”的组合"
        )
        if metric_id != recommended and not group_by:
            reason += f"；该变量建议使用“{METRICS[recommended].name}”"
        raise UnsupportedResearchQuery(reason)
    return spec


def registry_payload(city_mapping_version: str, cities: list[dict[str, str]]) -> dict:
    """生成前端和 OpenAPI 共用的可序列化注册表。"""

    combinations = []
    for spec in QUERY_SPECS:
        combinations.append({
            "id": spec.id,
            "metric": spec.metric,
            "observation": spec.observation,
            "group_by": spec.group_by,
            "source_view": spec.source_view,
            "completeness": spec.completeness,
            "sample_supported": spec.sample_strategy != "unavailable",
        })
    return {
        "version": REGISTRY_VERSION,
        "adapter_version": ADAPTER_VERSION,
        "city_mapping_version": city_mapping_version,
        "metrics": [asdict(item) for item in METRICS.values()],
        "variables": [
            {**asdict(item), "roles": list(item.roles)} for item in VARIABLES.values()
        ],
        "combinations": combinations,
        "cities": cities,
    }
