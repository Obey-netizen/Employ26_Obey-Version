"""研究聚合行的纯函数塑形、质量账本与证据编号。"""

from __future__ import annotations

from collections import defaultdict
from datetime import UTC, datetime
import hashlib
import json
from typing import Any

from city_mapping import CITY_MAPPING_VERSION, normalize_guangdong_city
from research_registry import ADAPTER_VERSION, METRICS, QuerySpec


def _point_id(spec_id: str, dimensions: dict[str, str]) -> str:
    canonical = json.dumps(dimensions, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(f"{spec_id}|{canonical}".encode("utf-8")).hexdigest()[:16]


def _evidence_id(spec: QuerySpec, context: dict[str, Any], data_fingerprint: str) -> str:
    payload = {
        "adapter": ADAPTER_VERSION,
        "spec": spec.id,
        "source_view": spec.source_view,
        "context": context,
        "data_fingerprint": data_fingerprint,
    }
    canonical = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return "ev-" + hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:20]


def _data_fingerprint(points: list[dict[str, Any]], denominator: int) -> str:
    """对本次返回聚合与分母生成短指纹；源视图刷新导致数值变化时证据 ID 随之变化。"""

    payload = {
        "denominator": denominator,
        "points": [
            {"dimensions": point["dimensions"], "value": point["value"]}
            for point in points
        ],
    }
    canonical = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:20]


def _row_dimensions(spec: QuerySpec, row: dict[str, Any]) -> tuple[str, str]:
    """返回 (label, group)，列顺序只由已注册 row_mode 解释。"""

    if spec.row_mode == "label_value":
        return str(row[spec.source_columns[0]]), ""
    if spec.row_mode == "group_label_value":
        return str(row[spec.source_columns[1]]), str(row[spec.source_columns[0]])
    if spec.row_mode == "label_group_value":
        return str(row[spec.source_columns[0]]), str(row[spec.source_columns[1]])
    raise ValueError(f"未实现的注册表行模式：{spec.row_mode}")


def shape_research_result(
    spec: QuerySpec,
    rows: list[dict[str, Any]],
    denominator: int,
    context: dict[str, Any],
) -> dict[str, Any]:
    """把真实物化视图行转换为统一研究响应，不隐藏映射和覆盖限制。"""

    metric = METRICS[spec.metric]
    aggregates: dict[tuple[str, str], int] = defaultdict(int)
    raw_labels: dict[tuple[str, str], set[str]] = defaultdict(set)
    city_codes: dict[tuple[str, str], str | None] = {}
    mapping_rows = {"mapped": 0, "unmapped": 0}
    mapping_values = {"mapped": 0, "unmapped": 0}

    for row in rows:
        label, group = _row_dimensions(spec, row)
        value = int(row[spec.source_columns[-1]])
        raw_city = label if spec.city_dimension == "observation" else group if spec.city_dimension == "group" else ""
        city = normalize_guangdong_city(raw_city) if raw_city else None
        if spec.city_dimension:
            if city is None:
                canonical_city = "未映射原始城市文本"
                city_code = None
                mapping_rows["unmapped"] += 1
                mapping_values["unmapped"] += value
            else:
                canonical_city = f"{city.name}市"
                city_code = city.code
                mapping_rows["mapped"] += 1
                mapping_values["mapped"] += value
            if spec.city_dimension == "observation":
                label = canonical_city
            else:
                group = canonical_city
        else:
            city_code = None

        key = (group, label)
        aggregates[key] += value
        if raw_city:
            raw_labels[key].add(raw_city)
        city_codes[key] = city_code

    variables = {spec.observation}
    if spec.group_by:
        variables.add(spec.group_by)
    sample_supported = spec.sample_strategy != "unavailable" and variables.issubset(
        {"publish_month", "source_platform", "work_city", "occupation_major"}
    )
    points = []
    if spec.observation == "publish_month":
        ordered_aggregates = sorted(aggregates.items(), key=lambda item: (item[0][1], item[0][0]))
    else:
        ordered_aggregates = sorted(
            aggregates.items(), key=lambda item: (item[0][0], -item[1], item[0][1])
        )
    for (group, label), value in ordered_aggregates:
        dimensions = {spec.observation: label}
        if spec.group_by:
            dimensions[spec.group_by] = group
        point = {
            "id": _point_id(spec.id, dimensions),
            "label": label,
            "group": group or None,
            "value": value,
            "dimensions": dimensions,
            "raw_city_labels": sorted(raw_labels[(group, label)]),
            "city_code": city_codes.get((group, label)),
            "sample_supported": sample_supported,
        }
        points.append(point)

    returned_value = sum(point["value"] for point in points)
    limitations = [
        "当前物化视图没有质量层列，请求中的 NLP 质量层仅被记录，未作为数据库筛选执行。",
        "当前尚未建立通过完整性检查的自然月登记，因此不能把日期边界自动包装为可靠趋势。",
    ]
    if spec.completeness == "top_n_partial":
        limitations.append("来源物化视图仅提供 Top N 行；未返回类别与未映射文本仍属于分母，当前结果不是完整分布。")
    if spec.population == "occupation_matched":
        limitations.append("职业结果属于派生匹配子集；未匹配记录通过全量分母差额呈现，不能解释为零。")
    if spec.population == "skill_processed":
        limitations.append("技能标签可一条记录对应多个标签，结果为条次且不可跨标签相加为招聘信息记录总数。")
    if spec.population == "major_matched":
        limitations.append("专业结果属于派生匹配子集；一条招聘信息记录可以关联多个专业，结果为关联条次且不可跨专业相加为招聘信息记录总数。")
    if spec.city_dimension:
        limitations.append(
            "城市映射只接受地级市名称前缀；区县孤立文本与歧义文本保持未映射。此映射不包含行政边界地图。"
        )
    if any((context.get("date_range"), context.get("platforms"), context.get("filters"), context.get("comparison"))):
        limitations.append(
            "当前注册物化视图不接受研究上下文筛选；时间范围、平台、筛选和比较设置已进入证据记录，但未改变本次聚合结果。"
        )
    limitations.append(
        "当前数据库尚未提供物化视图刷新版本号；证据保存本次返回聚合的结果指纹，但不能替代正式数据快照版本。"
    )

    residual = None
    if metric.additive and returned_value <= denominator:
        residual = denominator - returned_value

    data_fingerprint = _data_fingerprint(points, denominator)
    evidence_id = _evidence_id(spec, context, data_fingerprint)
    return {
        "query_id": evidence_id.replace("ev-", "q-"),
        "metric": {
            "id": metric.id,
            "name": metric.name,
            "unit": metric.unit,
            "definition": metric.definition,
            "additive": metric.additive,
        },
        "observation": spec.observation,
        "group_by": spec.group_by or None,
        "points": points,
        "evidence": {
            "id": evidence_id,
            "source_view": spec.source_view,
            "source_columns": list(spec.source_columns),
            "registry_query": spec.id,
            "adapter_version": ADAPTER_VERSION,
            "data_version": "materialized-view-refresh-version-unavailable",
            "data_fingerprint": data_fingerprint,
            "city_mapping_version": CITY_MAPPING_VERSION if spec.city_dimension else None,
            "executed_at": datetime.now(UTC).isoformat(),
            "context": context,
        },
        "quality": {
            "denominator": denominator,
            "denominator_label": "全部原始招聘信息记录",
            "returned_value": returned_value,
            "residual_or_not_returned": residual,
            "completeness": spec.completeness,
            "population": spec.population,
            "quality_filter_applied": False,
            "requested_quality_layers": list(context.get("quality_layers", [])),
            "city_mapping": {
                "version": CITY_MAPPING_VERSION,
                "source_rows_mapped": mapping_rows["mapped"],
                "source_rows_unmapped": mapping_rows["unmapped"],
                "value_mapped": mapping_values["mapped"],
                "value_unmapped": mapping_values["unmapped"],
            } if spec.city_dimension else None,
        "limitations": limitations,
        },
    }
