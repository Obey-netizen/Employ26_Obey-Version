"""专业需求分析页 SQL 口径层。

数据源为 test.job_major_regex_match_full_v1（正则匹配，约 1052 万条），
经由 test.major_dict_undergraduate（875 个本科专业）enrich 学科门类/专业类别，
部分维度关联 public.recruitment_jobs_normalized 获取城市/平台/学历。

全部聚合通过物化视图预计算，毫秒级查询。
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any

from db import fetch_rows

# —— KPI ——

# 有专业匹配的岗位总数——物化视图
SQL_TOTAL = "SELECT value FROM public.mv_dash_major_total"

# 覆盖学科门类数：13，物化视图兜底
SQL_DISCIPLINE_COUNT = (
    "SELECT COUNT(DISTINCT discipline)::bigint AS value "
    "FROM public.mv_dash_major_discipline"
)

# 覆盖专业类别数：物化视图行数
SQL_CATEGORY_COUNT = (
    "SELECT COUNT(*)::bigint AS value FROM public.mv_dash_major_category"
)

# 实配不同本科专业数——物化视图
SQL_UNIQUE_MAJORS = "SELECT value FROM public.mv_dash_major_unique"

METRIC_SQL: dict[str, str] = {
    "total_matched": SQL_TOTAL,
    "discipline_count": SQL_DISCIPLINE_COUNT,
    "category_count": SQL_CATEGORY_COUNT,
    "unique_majors": SQL_UNIQUE_MAJORS,
}

# —— 分布图 ——

# 图1：学科门类需求分布（13 条）
SQL_DIST_DISCIPLINE = (
    "SELECT discipline AS label, value FROM public.mv_dash_major_discipline "
    "ORDER BY value DESC"
)

# 图2：专业类别 Top 15（取服务端 LIMIT 15，MV 天然有序）
SQL_DIST_CATEGORY = (
    "SELECT label, value FROM public.mv_dash_major_category "
    "ORDER BY value DESC LIMIT 15"
)

# 图3：本科专业 Top 15
SQL_DIST_MAJOR_NAME = (
    "SELECT label, major_category, discipline, value "
    "FROM public.mv_dash_major_name "
    "ORDER BY value DESC LIMIT 15"
)

# 图4：平台 × 学科门类（长表：platform × discipline）
SQL_DIST_PLATFORM = (
    "SELECT platform, discipline, value "
    "FROM public.mv_dash_major_platform "
    "ORDER BY platform, value DESC"
)

# 图5：学科门类 × 学历要求（长表：discipline × education）
SQL_DIST_EDUCATION = (
    "SELECT discipline, education, value "
    "FROM public.mv_dash_major_education "
    "ORDER BY discipline, value DESC"
)

# 图6：学科门类 × 城市（长表，可切换学科过滤）
# 默认返回全部学科的 Top 10 城市；前端切换学科时过滤
SQL_DIST_CITY = (
    "SELECT discipline, city AS label, value "
    "FROM public.mv_dash_major_city "
    "ORDER BY discipline, value DESC"
)

DISTRIBUTION_SQL: dict[str, str] = {
    "discipline": SQL_DIST_DISCIPLINE,
    "category_top15": SQL_DIST_CATEGORY,
    "major_top15": SQL_DIST_MAJOR_NAME,
    "platform": SQL_DIST_PLATFORM,
    "education": SQL_DIST_EDUCATION,
    "city": SQL_DIST_CITY,
}

ALL_SQL: dict[str, str] = {**DISTRIBUTION_SQL}


def _fetch_single_metric(key: str, sql: str) -> tuple[str, int]:
    """执行单个 KPI 查询，供线程池并行调用。"""
    rows = fetch_rows(sql)
    return key, int(rows[0]["value"]) if rows else 0


def fetch_metrics() -> dict[str, int]:
    """并行执行 4 个 KPI 查询。

    Returns:
        dict[str, int]: 键为指标名，值为计数。
    """
    metrics: dict[str, int] = {}
    with ThreadPoolExecutor(max_workers=2) as executor:
        future_to_key = {
            executor.submit(_fetch_single_metric, key, sql): key
            for key, sql in METRIC_SQL.items()
        }
        for future in as_completed(future_to_key):
            key, value = future.result()
            metrics[key] = value
    return metrics


def _fetch_single_distribution(
    key: str, sql: str,
) -> tuple[str, list[dict[str, Any]]]:
    """执行单个分布查询，供线程池并行调用。"""
    rows = fetch_rows(sql)
    return key, [dict(r) for r in rows]


def fetch_distributions() -> dict[str, list[dict[str, Any]]]:
    """并行执行 6 组分布查询。

    Returns:
        dict[str, list[dict]]: 键为分布名，值为行列表。
    """
    result: dict[str, list[dict[str, Any]]] = {}
    with ThreadPoolExecutor(max_workers=3) as executor:
        future_to_key = {
            executor.submit(_fetch_single_distribution, key, sql): key
            for key, sql in ALL_SQL.items()
        }
        for future in as_completed(future_to_key):
            key, items = future.result()
            result[key] = items
    return result
