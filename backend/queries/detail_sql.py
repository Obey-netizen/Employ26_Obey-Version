"""数据明细查询页 SQL 口径集中定义。

跨三表合并：主表 recruitment_jobs_normalized（别名 x）LEFT JOIN occupation_detail_matches（o，
PK 1:1）与 skill_extraction_v3_results（s，recruitment_record_id 唯一索引）。
复用 jobs_sql 的归一化 CASE 与 build_where，口径与招聘页一致。

安全约定：用户值一律走 bind；WHERE 只拼接我方列名；排序走白名单；模板含正则花括号，
注入受信片段用 str.replace 而非 str.format。
"""

from __future__ import annotations

from typing import Any

from db import fetch_rows
from queries import jobs_sql

# —— 表与 JOIN 片段 ——
_MAIN = "public.recruitment_jobs_normalized AS x"
_OCC = "public.occupation_detail_matches"

# 技能表 recruitment_record_id 有唯一索引，直接 JOIN 不会放大行数。
_SKILL_DEDUP = (
    "public.skill_extraction_v3_results"
)

# 排序白名单：外部 sort 名 → 固定列表达式，杜绝注入。
SORT_WHITELIST: dict[str, str] = {
    "publish_date": "x.publish_date",
    "recruitment_record_id": "x.recruitment_record_id",
    "hard_skill_count": "s.hard_skill_count",
    "soft_skill_count": "s.soft_skill_count",
    "top1_score": "o.top1_score",
}
DEFAULT_SORT = "publish_date"

# 无任何用户筛选时用 reltuples 估算主表总数，避免对千万级全表精确 COUNT。
SQL_ESTIMATE = (
    "SELECT reltuples::bigint AS value FROM pg_class "
    "WHERE oid = 'public.recruitment_jobs_normalized'::regclass"
)

# 精确总数：WHERE 只引用主表 x 列，LEFT JOIN 不放大行数，COUNT 只查主表即可。
SQL_COUNT = f"SELECT COUNT(*) AS value FROM {_MAIN} WHERE {{where}}"


def _compose(template: str, **parts: str) -> str:
    """把受信片段注入模板（用 replace 而非 format，避开 where 内正则花括号）。

    Args:
        template: 含 `{name}` 占位的 SQL 模板。
        **parts: 形如 where=..., order_by=... 的受信片段。

    Returns:
        str: 注入后的 SQL。
    """
    sql = template
    for name, value in parts.items():
        sql = sql.replace("{" + name + "}", value)
    return sql


def build_detail_where(
    keyword: str | None = None,
    **filters: str | None,
) -> tuple[str, dict[str, Any]]:
    """复用 jobs_sql.build_where，再追加可选关键词（仅搜 job_title）。

    Args:
        keyword: 岗位名关键词，ILIKE 模糊匹配；None/空 表示不加。
        **filters: 与 jobs_sql.build_where 同名的 7 个可选筛选键。

    Returns:
        tuple[str, dict]: (where_sql, binds)，值全走 bind，可注入受信模板。
            无任何筛选/关键词时 binds 为空（用于总数估算判定）。
    """
    where, binds = jobs_sql.build_where(**filters)
    if keyword:
        where = where + " AND x.job_title ILIKE :keyword"
        binds["keyword"] = f"%{keyword}%"
    return where, binds


def resolve_order(sort: str | None, order: str | None) -> str:
    """把外部 sort/order 解析为安全 ORDER BY 表达式。

    非白名单 sort 回落 publish_date；order 非 asc/desc 回落 desc。技能列 99.8% 为 NULL，
    DESC 显式 NULLS LAST；统一追加稳定次序键 x.recruitment_record_id 保证 OFFSET 分页确定性。

    Args:
        sort: 外部排序字段名。
        order: 'asc' 或 'desc'。

    Returns:
        str: 形如 "x.publish_date DESC NULLS LAST, x.recruitment_record_id DESC"。
    """
    column = SORT_WHITELIST.get(sort or "", SORT_WHITELIST[DEFAULT_SORT])
    direction = "ASC" if (order or "").lower() == "asc" else "DESC"
    nulls = "NULLS LAST" if direction == "DESC" else "NULLS FIRST"
    return f"{column} {direction} {nulls}, x.recruitment_record_id {direction}"


def _records_offset(page: int, page_size: int) -> tuple[int, int]:
    """规整分页参数并算 (offset, limit)。page≥1；page_size 限 1..200，非法回落 50。"""
    safe_size = page_size if page_size and 1 <= page_size <= 200 else 50
    safe_page = page if page and page >= 1 else 1
    return (safe_page - 1) * safe_size, safe_size


# —— 明细列表 / 导出 SQL 模板 ——
# 优化：先用子查询定位目标行（避免三表全量 JOIN 后排序），再 LEFT JOIN 附加表取列。
_RECORDS_CORE = (
    "SELECT x.recruitment_record_id, x.source_platform, x.work_city, x.job_title, "
    "x.publish_date, x.education_requirement_raw, x.experience_requirement_raw "
    f"FROM {_MAIN} WHERE {{where}} ORDER BY {{order_by}} OFFSET :offset LIMIT :limit"
)
_RECORDS_WITH_JOINS = (
    "SELECT c.*, o.occupation_title, o.is_matched, s.hard_skill_count, s.soft_skill_count "
    f"FROM ({{core}}) AS c "
    f"LEFT JOIN {_OCC} AS o ON o.recruitment_record_id = c.recruitment_record_id "
    f"LEFT JOIN {_SKILL_DEDUP} AS s ON s.recruitment_record_id = c.recruitment_record_id "
    "ORDER BY {{order_by}}"
)
RECORDS_TEMPLATE = _RECORDS_WITH_JOINS

# 导出模板：同样子查询策略，但子查询仅 LIMIT 无 OFFSET
_EXPORT_CORE = (
    "SELECT x.recruitment_record_id, x.source_platform, x.work_city, x.job_title, "
    "x.publish_date, x.education_requirement_raw, x.experience_requirement_raw "
    f"FROM {_MAIN} WHERE {{where}} ORDER BY {{order_by}} LIMIT 50000"
)
EXPORT_TEMPLATE = (
    "SELECT c.*, o.occupation_title, o.is_matched, s.hard_skill_count, s.soft_skill_count "
    f"FROM ({{core}}) AS c "
    f"LEFT JOIN {_OCC} AS o ON o.recruitment_record_id = c.recruitment_record_id "
    f"LEFT JOIN {_SKILL_DEDUP} AS s ON s.recruitment_record_id = c.recruitment_record_id "
    "ORDER BY {{order_by}}"
)

# —— 单条点查 SQL ——
SQL_RECORD_MAIN = (
    "SELECT x.recruitment_record_id, x.source_platform, x.work_city, x.job_title, "
    "x.publish_date, x.education_requirement_raw, x.experience_requirement_raw, "
    "x.job_description_raw, x.salary_raw, x.company_name, "
    "x.company_size_raw, x.company_industry_raw "
    f"FROM {_MAIN} WHERE x.recruitment_record_id = :rid LIMIT 1"
)

# 中文层级列双引号包裹并取 ASCII 别名，保持 Pydantic 字段名为 ASCII。
SQL_RECORD_OCC = (
    "SELECT occupation_code, occupation_title, "
    '"大类" AS category_major, "中类" AS category_medium, '
    '"小类" AS category_minor, "细类" AS category_detail, '
    "top1_score, is_matched "
    f"FROM {_OCC} WHERE recruitment_record_id = :rid LIMIT 1"
)

# recruitment_record_id 唯一索引，直查即可。
SQL_RECORD_SKILL = (
    "SELECT hard_skills, hard_skill_count, soft_skills, soft_skill_count "
    "FROM public.skill_extraction_v3_results "
    "WHERE recruitment_record_id = :rid"
)


def _as_int(value: Any) -> int | None:
    """空值保持 None，否则转 int。"""
    return None if value is None else int(value)


def _as_float(value: Any) -> float | None:
    """空值保持 None，否则转 float。"""
    return None if value is None else float(value)


def _as_list(value: Any) -> list[str]:
    """jsonb 列表已被 psycopg3 解码为 Python list；非列表兜底空列表。"""
    if isinstance(value, list):
        return [str(v) for v in value]
    return []


def _to_row(r: dict[str, Any]) -> dict[str, Any]:
    """把一行 DB 映射转换为 DetailRow 所需的扁平 dict（保持可空语义）。"""
    return {
        "recruitment_record_id": r["recruitment_record_id"],
        "source_platform": r.get("source_platform"),
        "work_city": r.get("work_city"),
        "job_title": r.get("job_title"),
        "publish_date": r.get("publish_date"),
        "education_requirement_raw": r.get("education_requirement_raw"),
        "experience_requirement_raw": r.get("experience_requirement_raw"),
        "occupation_title": r.get("occupation_title"),
        "is_matched": r.get("is_matched"),
        "hard_skill_count": _as_int(r.get("hard_skill_count")),
        "soft_skill_count": _as_int(r.get("soft_skill_count")),
    }


def fetch_records(
    page: int,
    page_size: int,
    sort: str | None,
    order: str | None,
    keyword: str | None,
    filters: dict[str, Any],
) -> dict[str, Any]:
    """执行明细分页查询，含总数策略（无筛选估算 / 有筛选精确）。

    优化策略：先用子查询在主表上排序+分页拿到 rid 列表，再 LEFT JOIN
    附加表（occ/skill），将重 JOIN 缩小到仅 50 行而非千万行。
    """
    where, binds = build_detail_where(keyword=keyword, **filters)
    order_by = resolve_order(sort, order)
    offset, limit = _records_offset(page, page_size)
    safe_page = offset // limit + 1

    # 子查询：主表排序+分页（有索引则极快）
    core_sql = (
        "SELECT x.recruitment_record_id, x.source_platform, x.work_city, x.job_title, "
        "x.publish_date, x.education_requirement_raw, x.experience_requirement_raw "
        f"FROM {_MAIN} WHERE {where} ORDER BY {order_by} OFFSET :offset LIMIT :limit"
    )
    core_binds = dict(binds, offset=offset, limit=limit)
    # 外层 ORDER BY：将 x. 前缀替换为 c. 前缀
    outer_order = order_by.replace("x.", "c.")
    final_sql = (
        "SELECT c.*, o.occupation_title, o.is_matched, s.hard_skill_count, s.soft_skill_count "
        f"FROM ({core_sql}) AS c "
        f"LEFT JOIN {_OCC} AS o ON o.recruitment_record_id = c.recruitment_record_id "
        f"LEFT JOIN {_SKILL_DEDUP} AS s ON s.recruitment_record_id = c.recruitment_record_id "
        f"ORDER BY {outer_order}"
    )
    rows = fetch_rows(final_sql, core_binds)

    if binds:  # 任一筛选/关键词都会产生 bind → 精确 COUNT（仅主表）
        total_rows = fetch_rows(_compose(SQL_COUNT, where=where), binds)
        total = int(total_rows[0]["value"]) if total_rows else 0
        is_estimate = False
    else:  # 无任何用户筛选 → reltuples 估算
        est_rows = fetch_rows(SQL_ESTIMATE)
        total = int(est_rows[0]["value"]) if est_rows else 0
        is_estimate = True

    return {
        "rows": [_to_row(r) for r in rows],
        "total": total,
        "page": safe_page,
        "page_size": limit,
        "total_is_estimate": is_estimate,
    }


def fetch_record(rid: str) -> dict[str, Any] | None:
    """按 recruitment_record_id 点查单条全详情；主表查无返回 None（路由转 404）。

    Args:
        rid: 招聘记录 ID（text）。

    Returns:
        dict | None: {主表扁平字段..., occupation: dict|None, skills: dict|None}。
    """
    main_rows = fetch_rows(SQL_RECORD_MAIN, {"rid": rid})
    if not main_rows:
        return None
    main = dict(main_rows[0])

    occ_rows = fetch_rows(SQL_RECORD_OCC, {"rid": rid})
    occupation = None
    if occ_rows:
        o = occ_rows[0]
        occupation = {
            "occupation_code": o.get("occupation_code"),
            "occupation_title": o.get("occupation_title"),
            "category_major": o.get("category_major"),
            "category_medium": o.get("category_medium"),
            "category_minor": o.get("category_minor"),
            "category_detail": o.get("category_detail"),
            "top1_score": _as_float(o.get("top1_score")),
            "is_matched": o.get("is_matched"),
        }

    skill_rows = fetch_rows(SQL_RECORD_SKILL, {"rid": rid})
    skills = None
    if skill_rows:
        s = skill_rows[0]
        skills = {
            "hard_skills": _as_list(s.get("hard_skills")),
            "hard_skill_count": _as_int(s.get("hard_skill_count")),
            "soft_skills": _as_list(s.get("soft_skills")),
            "soft_skill_count": _as_int(s.get("soft_skill_count")),
        }

    main["occupation"] = occupation
    main["skills"] = skills
    return main


def fetch_export_rows(
    sort: str | None,
    order: str | None,
    keyword: str | None,
    filters: dict[str, Any],
) -> list[dict[str, Any]]:
    """执行导出查询（无分页，封顶 5 万行），返回与表格同列的扁平行。

    同样用子查询策略：先取主表行，再 JOIN 附加表。
    """
    where, binds = build_detail_where(keyword=keyword, **filters)
    order_by = resolve_order(sort, order)

    core_sql = (
        "SELECT x.recruitment_record_id, x.source_platform, x.work_city, x.job_title, "
        "x.publish_date, x.education_requirement_raw, x.experience_requirement_raw "
        f"FROM {_MAIN} WHERE {where} ORDER BY {order_by} LIMIT 50000"
    )
    outer_order = order_by.replace("x.", "c.")
    final_sql = (
        "SELECT c.*, o.occupation_title, o.is_matched, s.hard_skill_count, s.soft_skill_count "
        f"FROM ({core_sql}) AS c "
        f"LEFT JOIN {_OCC} AS o ON o.recruitment_record_id = c.recruitment_record_id "
        f"LEFT JOIN {_SKILL_DEDUP} AS s ON s.recruitment_record_id = c.recruitment_record_id "
        f"ORDER BY {outer_order}"
    )
    rows = fetch_rows(final_sql, binds)
    return [_to_row(r) for r in rows]
