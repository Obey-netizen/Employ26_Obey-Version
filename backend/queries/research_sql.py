"""确定性研究查询的只读 ``mv_dash_*`` 适配与有限样本回溯。"""

from __future__ import annotations

from typing import Any

from db import fetch_rows
from research_registry import QuerySpec

SQL_DENOMINATOR = "SELECT value FROM public.mv_dash_total_jobs"

_SAMPLE_COLUMNS = (
    "x.recruitment_record_id, x.source_platform, x.work_city, "
    "x.job_title, x.publish_date"
)
_OCCUPATION_MAJOR_CASE = (
    "CASE LEFT(o.occupation_code, 1) "
    "WHEN '1' THEN '党的机关、国家机关、群众团体和社会组织、企事业单位负责人' "
    "WHEN '2' THEN '专业技术人员' "
    "WHEN '3' THEN '办事人员和有关人员' "
    "WHEN '4' THEN '社会生产服务和生活服务人员' "
    "WHEN '5' THEN '农、林、牧、渔业生产及辅助人员' "
    "WHEN '6' THEN '生产制造及有关人员' "
    "WHEN '7' THEN '军人' "
    "WHEN '8' THEN '不便分类的其他从业人员' "
    "ELSE '未知' END"
)


def fetch_registered_rows(spec: QuerySpec) -> tuple[list[dict[str, Any]], int]:
    """执行注册表中的固定视图/列查询，并读取统一全量分母。"""

    columns = ", ".join(spec.source_columns)
    sql = f"SELECT {columns} FROM {spec.source_view} ORDER BY {spec.order_by}"
    rows = fetch_rows(sql)
    denominator_rows = fetch_rows(SQL_DENOMINATOR)
    denominator = int(denominator_rows[0]["value"]) if denominator_rows else 0
    return rows, denominator


def fetch_point_samples(
    spec: QuerySpec,
    point: dict[str, Any],
    limit: int,
) -> list[dict[str, Any]]:
    """按已执行证据点回到最多 20 条招聘信息样本。

    条件列和 JOIN 由注册变量决定；点值全部使用 bind。尚未核验可逆规则的技能和专业
    组合不会进入本函数。
    """

    dimensions = point["dimensions"]
    clauses = ["x.publish_date IS NOT NULL", "x.publish_date <> ''"]
    binds: dict[str, Any] = {"limit": max(1, min(int(limit), 20))}
    joins = ""

    if "source_platform" in dimensions:
        clauses.append("x.source_platform = :platform")
        binds["platform"] = dimensions["source_platform"]
    if "publish_month" in dimensions:
        clauses.append("x.publish_date LIKE :publish_month")
        binds["publish_month"] = f"{dimensions['publish_month']}%"
    if "work_city" in dimensions:
        raw_labels = list(point.get("raw_city_labels") or [])
        if not raw_labels:
            return []
        city_clauses = []
        for index, label in enumerate(raw_labels[:30]):
            key = f"city_{index}"
            city_clauses.append(f"x.work_city = :{key}")
            binds[key] = label
        clauses.append("(" + " OR ".join(city_clauses) + ")")
    if "occupation_major" in dimensions:
        joins = (
            " JOIN public.occupation_detail_matches AS o "
            "ON o.recruitment_record_id = x.recruitment_record_id "
        )
        clauses.append("o.is_matched IS TRUE")
        clauses.append(f"({_OCCUPATION_MAJOR_CASE}) = :occupation_major")
        binds["occupation_major"] = dimensions["occupation_major"]

    sql = (
        f"SELECT {_SAMPLE_COLUMNS} FROM public.recruitment_jobs_normalized AS x"
        f"{joins} WHERE {' AND '.join(clauses)} "
        "ORDER BY x.publish_date DESC NULLS LAST, x.recruitment_record_id DESC "
        "LIMIT :limit"
    )
    return fetch_rows(sql, binds)
