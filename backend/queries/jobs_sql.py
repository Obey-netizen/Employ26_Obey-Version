"""招聘数据分析页 SQL 口径集中定义。

包含三列自由文本的归一化 CASE 片段、安全动态 WHERE 构造、以及并行 fetch 函数。
所有查询只读 public.recruitment_jobs_normalized，schema 显式限定，表别名统一用 x。

安全约定：用户输入一律走 SQLAlchemy bind 占位符，WHERE 只拼接我方控制的列名；
SQL 模板含正则花括号，注入受信 where 片段时用 str.replace 而非 str.format。
"""

from __future__ import annotations

from typing import Any

from concurrent.futures import ThreadPoolExecutor, as_completed

from db import fetch_rows

# —— 归一化 CASE 片段（顺序敏感，首个命中生效；表别名 x） ——

# 学历：不限 / 高中、中专、中技 / 大专 / 本科 / 硕士 / 博士 / 其他
CASE_EDUCATION = (
    "CASE "
    "WHEN x.education_requirement_raw IS NULL OR btrim(x.education_requirement_raw) = '' THEN '不限' "
    "WHEN x.education_requirement_raw LIKE '%不限%' THEN '不限' "
    "WHEN x.education_requirement_raw LIKE '%博士%' THEN '博士' "
    "WHEN x.education_requirement_raw LIKE '%硕士%' OR x.education_requirement_raw LIKE '%研究生%' THEN '硕士' "
    "WHEN x.education_requirement_raw LIKE '%本科%' THEN '本科' "
    "WHEN x.education_requirement_raw LIKE '%大专%' THEN '大专' "
    "WHEN x.education_requirement_raw LIKE '%高中%' OR x.education_requirement_raw LIKE '%中专%' "
    "OR x.education_requirement_raw LIKE '%中技%' OR x.education_requirement_raw LIKE '%中职%' THEN '高中/中专/中技' "
    "ELSE '其他' END"
)

# 经验：不限（含经验不限/无经验）/ 在校生、应届生 / 1年 / 2年 / 3年 / 1-3年 / 3-5年 / 5-10年 / 10年以上 / 其他
# 范围档优先于单值档；5-10年 必须在 10年以上 之前，否则会被 '%10年%' 抢先。
CASE_EXPERIENCE = (
    "CASE "
    "WHEN x.experience_requirement_raw IS NULL OR btrim(x.experience_requirement_raw) = '' THEN '不限' "
    "WHEN x.experience_requirement_raw LIKE '%经验不限%' OR x.experience_requirement_raw LIKE '%无经验%' "
    "OR x.experience_requirement_raw LIKE '%不限%' THEN '不限' "
    "WHEN x.experience_requirement_raw LIKE '%在校%' OR x.experience_requirement_raw LIKE '%应届%' THEN '在校生/应届生' "
    "WHEN x.experience_requirement_raw LIKE '%5-10年%' THEN '5-10年' "
    "WHEN x.experience_requirement_raw LIKE '%10年%' THEN '10年以上' "
    "WHEN x.experience_requirement_raw LIKE '%3-5年%' THEN '3-5年' "
    "WHEN x.experience_requirement_raw LIKE '%1-3年%' THEN '1-3年' "
    "WHEN x.experience_requirement_raw LIKE '%3年%' THEN '3年' "
    "WHEN x.experience_requirement_raw LIKE '%2年%' THEN '2年' "
    "WHEN x.experience_requirement_raw LIKE '%1年%' THEN '1年' "
    "ELSE '其他' END"
)

# 公司规模：不限 / 少于50人 / 50-99人 / 100-499人 / 500-999人 / 1000-9999人 / 10000人以上 / 其他
# 最佳努力分档（源档位有重叠）；大档优先，100- 在 50- 之前以保护 150-500 这类落入 100-499。
CASE_COMPANY_SIZE = (
    "CASE "
    "WHEN x.company_size_raw IS NULL OR btrim(x.company_size_raw) = '' OR x.company_size_raw LIKE '%不限%' THEN '不限' "
    "WHEN x.company_size_raw LIKE '%10000%' THEN '10000人以上' "
    "WHEN x.company_size_raw LIKE '%5000-%' OR x.company_size_raw LIKE '%2000-%' "
    "OR x.company_size_raw LIKE '%1000-%' THEN '1000-9999人' "
    "WHEN x.company_size_raw LIKE '%500-%' THEN '500-999人' "
    "WHEN x.company_size_raw LIKE '%100-%' OR x.company_size_raw LIKE '%150-%' "
    "OR x.company_size_raw LIKE '%300-%' THEN '100-499人' "
    "WHEN x.company_size_raw LIKE '%50-%' THEN '50-99人' "
    "WHEN x.company_size_raw LIKE '%少于50%' OR x.company_size_raw LIKE '%1-49%' "
    "OR x.company_size_raw LIKE '%20人%' OR x.company_size_raw LIKE '%以下%' THEN '少于50人' "
    "ELSE '其他' END"
)


def build_where(
    platform: str | None = None,
    city: str | None = None,
    start: str | None = None,
    end: str | None = None,
    education: str | None = None,
    experience: str | None = None,
    industry: str | None = None,
) -> tuple[str, dict[str, Any]]:
    """构造安全动态 WHERE 子句与 bind 参数字典。

    仅拼接我方控制的列名与占位符，所有用户值进入 binds，杜绝字符串插值。
    基础守卫恒定加入（publish_date / work_city 非空），保证统计口径稳定。

    Args:
        platform: 来源平台原始值（等值过滤），None 表示不过滤。
        city: 工作城市原始值（等值过滤）。
        start: 起始日期 'YYYY-MM-DD'（含当日）。
        end: 结束日期 'YYYY-MM-DD'（含当日）。
        education: 归一化后的学历桶名（与 CASE_EDUCATION 输出一致）。
        experience: 归一化后的经验桶名。
        industry: 公司行业原始值（等值过滤）。

    Returns:
        tuple[str, dict]: (where_sql, binds)。where_sql 可直接拼入受信模板。
    """
    clauses: list[str] = [
        "x.publish_date IS NOT NULL AND x.publish_date <> ''",
        "x.work_city IS NOT NULL AND x.work_city <> ''",
    ]
    binds: dict[str, Any] = {}

    if platform:
        clauses.append("x.source_platform = :platform")
        binds["platform"] = platform
    if city:
        clauses.append("x.work_city = :city")
        binds["city"] = city
    if industry:
        clauses.append("x.company_industry_raw = :industry")
        binds["industry"] = industry
    if education:
        clauses.append(f"({CASE_EDUCATION}) = :education")
        binds["education"] = education
    if experience:
        clauses.append(f"({CASE_EXPERIENCE}) = :experience")
        binds["experience"] = experience
    if start:
        clauses.append(
            r"x.publish_date ~ '^\d{4}-\d{2}-\d{2}' AND x.publish_date::date >= CAST(:start AS date)"
        )
        binds["start"] = start
    if end:
        clauses.append(
            r"x.publish_date ~ '^\d{4}-\d{2}-\d{2}' AND x.publish_date::date <= CAST(:end AS date)"
        )
        binds["end"] = end

    return " AND ".join(clauses), binds


_TABLE = "public.recruitment_jobs_normalized AS x"

# —— 分布 SQL 模板（plain string，含字面 {where}，经 _compose 注入受信片段） ——
# 归一化三列用 CASE 作为 label；城市/行业用原始列并 Top 15。
DISTRIBUTION_TEMPLATES: dict[str, str] = {
    "platform": (
        "SELECT x.source_platform AS label, COUNT(*) AS value "
        f"FROM {_TABLE} WHERE {{where}} GROUP BY 1 ORDER BY value DESC"
    ),
    "city_top": (
        "SELECT x.work_city AS label, COUNT(*) AS value "
        f"FROM {_TABLE} WHERE {{where}} GROUP BY 1 ORDER BY value DESC LIMIT 15"
    ),
    "education": (
        f"SELECT {CASE_EDUCATION} AS label, COUNT(*) AS value "
        f"FROM {_TABLE} WHERE {{where}} GROUP BY 1 ORDER BY value DESC"
    ),
    "experience": (
        f"SELECT {CASE_EXPERIENCE} AS label, COUNT(*) AS value "
        f"FROM {_TABLE} WHERE {{where}} GROUP BY 1 ORDER BY value DESC"
    ),
    "industry_top": (
        "SELECT x.company_industry_raw AS label, COUNT(*) AS value "
        f"FROM {_TABLE} WHERE {{where}} "
        "AND x.company_industry_raw IS NOT NULL AND x.company_industry_raw <> '' "
        "GROUP BY 1 ORDER BY value DESC LIMIT 15"
    ),
    "company_size": (
        f"SELECT {CASE_COMPANY_SIZE} AS label, COUNT(*) AS value "
        f"FROM {_TABLE} WHERE {{where}} GROUP BY 1 ORDER BY value DESC"
    ),
}

# 筛选结果总数
SQL_TOTAL = f"SELECT COUNT(*) AS value FROM {_TABLE} WHERE {{where}}"

# 招聘趋势（按月），复用总览口径；publish_date 为 text，先正则护栏再 cast。
SQL_TRENDS = (
    "SELECT to_char(date_trunc('month', x.publish_date::timestamp), 'YYYY-MM') AS month, "
    "COUNT(*) AS value "
    f"FROM {_TABLE} WHERE {{where}} AND x.publish_date ~ '^\\d{{4}}-\\d{{2}}-\\d{{2}}' "
    "GROUP BY 1 ORDER BY 1"
)

# —— filter-options 物化视图查询（毫秒级）——
_JOBS_OPT_MV = "public.mv_dash_jobs_{name}"
OPTION_SQL: dict[str, str] = {
    "platforms":    f"SELECT v FROM {_JOBS_OPT_MV.format(name='platforms')}",
    "cities":       f"SELECT v FROM {_JOBS_OPT_MV.format(name='cities')}",
    "educations":   f"SELECT v FROM {_JOBS_OPT_MV.format(name='educations')}",
    "experiences":  f"SELECT v FROM {_JOBS_OPT_MV.format(name='experiences')}",
    "company_sizes": f"SELECT v FROM {_JOBS_OPT_MV.format(name='sizes')}",
    "industries":   f"SELECT v FROM {_JOBS_OPT_MV.format(name='industries')}",
    "dates":        f"SELECT date_min, date_max FROM {_JOBS_OPT_MV.format(name='dates')}",
}


def _compose(template: str, where: str) -> str:
    """把受信 where 片段注入模板（用 replace 而非 format，避开正则花括号冲突）。"""
    return template.replace("{where}", where)


def _fetch_distribution_pair(
    key: str, template: str, where: str, binds: dict[str, Any]
) -> tuple[str, list[dict[str, Any]]]:
    """执行单条分布查询，供线程池并行调用。"""
    rows = fetch_rows(_compose(template, where), binds)
    return key, [{"label": r["label"], "value": int(r["value"])} for r in rows]


# 无筛选态分布 MV（首屏快）；有筛选态走实时聚合（依赖索引）
_DIST_MV = "public.mv_dash_jobs_dist_{name}"
_DIST_MV_KEYS = {
    "platform": "platform",
    "city_top": "city_top",
    "education": "education",
    "experience": "experience",
    "industry_top": "industry_top",
    "company_size": "company_size",
}
_TREND_MV = "public.mv_dash_jobs_dist_trends"


def fetch_distributions(filters: dict[str, Any]) -> dict[str, Any]:
    """并行执行 6 组分布查询 + 总数。

    无任何筛选时命中物化视图（毫秒级）；有筛选时实时聚合（依赖索引）。
    """
    active = {k: v for k, v in filters.items() if v}
    result: dict[str, Any] = {}

    if not active:
        # 无筛选 → 全部读 MV
        def _fetch_mv(key: str) -> tuple[str, list[dict[str, Any]]]:
            mv_name = _DIST_MV_KEYS[key]
            sql = f"SELECT label, value FROM {_DIST_MV.format(name=mv_name)} ORDER BY value DESC"
            rows = fetch_rows(sql)
            return key, [{"label": r["label"], "value": int(r["value"])} for r in rows]

        with ThreadPoolExecutor(max_workers=6) as executor:
            futures = {executor.submit(_fetch_mv, key): key for key in _DIST_MV_KEYS}
            for future in as_completed(futures):
                key, items = future.result()
                result[key] = items
        # 总数从总览 MV 取
        total_rows = fetch_rows("SELECT value FROM public.mv_dash_total_jobs")
        result["total_filtered"] = int(total_rows[0]["value"]) if total_rows else 0
        return result

    # 有筛选 → 实时聚合（索引加速）
    where, binds = build_where(**filters)
    with ThreadPoolExecutor(max_workers=4) as executor:
        future_to_key = {
            executor.submit(_fetch_distribution_pair, key, tpl, where, binds): key
            for key, tpl in DISTRIBUTION_TEMPLATES.items()
        }
        for future in as_completed(future_to_key):
            key, items = future.result()
            result[key] = items
    total_rows = fetch_rows(_compose(SQL_TOTAL, where), binds)
    result["total_filtered"] = int(total_rows[0]["value"]) if total_rows else 0
    return result


def fetch_trends(filters: dict[str, Any]) -> dict[str, Any]:
    """执行按月趋势查询。无筛选读 MV，有筛选实时聚合。"""
    active = {k: v for k, v in filters.items() if v}
    if not active:
        rows = fetch_rows(f"SELECT month, value FROM {_TREND_MV} ORDER BY month")
        points = [{"month": r["month"], "value": int(r["value"])} for r in rows]
        total_rows = fetch_rows("SELECT value FROM public.mv_dash_total_jobs")
        return {"points": points, "total_filtered": int(total_rows[0]["value"]) if total_rows else 0}

    where, binds = build_where(**filters)
    rows = fetch_rows(_compose(SQL_TRENDS, where), binds)
    points = [{"month": r["month"], "value": int(r["value"])} for r in rows]
    total_rows = fetch_rows(_compose(SQL_TOTAL, where), binds)
    total_filtered = int(total_rows[0]["value"]) if total_rows else 0
    return {"points": points, "total_filtered": total_filtered}


def fetch_filter_options() -> dict[str, Any]:
    """执行 7 条静态查询，返回筛选下拉所需选项与日期边界。

    Returns:
        dict: platforms/cities/educations/experiences/company_sizes/industries 为字符串列表，
            date_min/date_max 为 'YYYY-MM-DD' 或 None。
    """
    options: dict[str, Any] = {}
    for key in ("platforms", "cities", "educations", "experiences", "company_sizes", "industries"):
        rows = fetch_rows(OPTION_SQL[key])
        options[key] = [r["v"] for r in rows if r["v"] not in (None, "")]
    date_rows = fetch_rows(OPTION_SQL["dates"])
    if date_rows and date_rows[0]["date_min"] is not None:
        options["date_min"] = str(date_rows[0]["date_min"])
        options["date_max"] = str(date_rows[0]["date_max"])
    else:
        options["date_min"] = None
        options["date_max"] = None
    return options
