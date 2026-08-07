"""总览页 SQL 口径集中定义。

每条 SQL 附中文注释说明统计口径，满足需求文档「图表口径需在代码或接口文档中明确」。
所有查询均为只读聚合，schema 显式限定，中文列名用双引号包裹。
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any

from db import fetch_rows

# —— 8 个 KPI ——

# 招聘记录总数——物化视图精确值
SQL_TOTAL_JOBS = "SELECT value FROM public.mv_dash_total_jobs"

# 平台数量：pg_stats.n_distinct 近似值（基数极小≈3，与精确值一致）
SQL_PLATFORM_COUNT = (
    "SELECT round(n_distinct)::bigint AS value "
    "FROM pg_stats "
    "WHERE schemaname='public' AND tablename='recruitment_jobs_normalized' "
    "AND attname='source_platform' AND n_distinct > 0"
)

# 覆盖城市数量：pg_stats.n_distinct 近似值
SQL_CITY_COUNT = (
    "SELECT round(n_distinct)::bigint AS value "
    "FROM pg_stats "
    "WHERE schemaname='public' AND tablename='recruitment_jobs_normalized' "
    "AND attname='work_city' AND n_distinct > 0"
)

# 岗位数量：pg_stats.n_distinct 近似值
SQL_JOB_TITLE_COUNT = (
    "SELECT round(n_distinct)::bigint AS value "
    "FROM pg_stats "
    "WHERE schemaname='public' AND tablename='recruitment_jobs_normalized' "
    "AND attname='job_title' AND n_distinct > 0"
)

# 已解析描述数量——物化视图精确值
SQL_PARSED_COUNT = "SELECT value FROM public.mv_dash_parsed_count"

# 技能抽取样本数：全量 V3 抽取结果，用 reltuples 近似以加速。
SQL_SKILL_COUNT = (
    "SELECT c.reltuples::bigint AS value "
    "FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace "
    "WHERE n.nspname = 'public' AND c.relname = 'skill_extraction_v3_results'"
)

# 已完成职业匹配数量——物化视图精确值
SQL_MATCH_COUNT = "SELECT value FROM public.mv_dash_match_count"

# 标注任务数量：标注联查视图中 task_id 去重计数
SQL_ANNOTATION_TASK_COUNT = (
    "SELECT COUNT(DISTINCT task_id) AS value "
    "FROM annotations.v_label_studio_task_annotations_v2"
)

METRIC_SQL: dict[str, str] = {
    "total_jobs": SQL_TOTAL_JOBS,
    "platform_count": SQL_PLATFORM_COUNT,
    "city_count": SQL_CITY_COUNT,
    "job_title_count": SQL_JOB_TITLE_COUNT,
    "parsed_count": SQL_PARSED_COUNT,
    "skill_count": SQL_SKILL_COUNT,
    "match_count": SQL_MATCH_COUNT,
    "annotation_task_count": SQL_ANNOTATION_TASK_COUNT,
}

# —— 图 2：招聘趋势（按月）—— 物化视图
SQL_TRENDS = "SELECT month, value FROM public.mv_dash_trends ORDER BY month"

# —— 图 1：各平台招聘分布 —— 物化视图
SQL_DIST_PLATFORM = "SELECT label, value FROM public.mv_dash_platform_dist ORDER BY value DESC"

# —— 图 3：城市招聘 Top 15 —— 物化视图
SQL_DIST_CITY = "SELECT label, value FROM public.mv_dash_city_top ORDER BY value DESC"

# —— 图 4：职业大类分布 —— 物化视图
SQL_DIST_OCCUPATION = "SELECT label, value FROM public.mv_dash_occ_major ORDER BY value DESC"

# —— 图 5：硬技能 Top 15（物化视图）——
SQL_DIST_HARD_SKILL = "SELECT label, value FROM public.mv_dash_hard_top ORDER BY value DESC"

# —— 图 6：软技能维度分布（物化视图）——
SQL_DIST_SOFT_SKILL = "SELECT label, value FROM public.mv_dash_soft_dimension ORDER BY value DESC"

DISTRIBUTION_SQL: dict[str, str] = {
    "platform": SQL_DIST_PLATFORM,
    "city_top15": SQL_DIST_CITY,
    "occupation_major": SQL_DIST_OCCUPATION,
    "hard_skill_top15": SQL_DIST_HARD_SKILL,
    "soft_skill_dimension": SQL_DIST_SOFT_SKILL,
}


def _fetch_single_metric(key: str, sql: str) -> tuple[str, int]:
    """执行单个 KPI 查询，供线程池并行调用。"""
    rows = fetch_rows(sql)
    return key, int(rows[0]["value"]) if rows else 0


def fetch_metrics() -> dict[str, int]:
    """并行执行 8 个 KPI 查询，返回扁平整数字典。

    把原本串行的 8 条 COUNT 改为并行，可将冷启动时间从约 50 秒降到
    最慢单查询的 15 秒左右，避免浏览器/代理超时断连。

    Returns:
        dict[str, int]: 键为指标名，值为计数。
    """
    metrics: dict[str, int] = {}
    # max_workers=4 避免并发查询过多把 PG 连接池打满；
    # 连接池已在 db.py 扩大到 20，仍留有余量给 trends/distributions。
    with ThreadPoolExecutor(max_workers=4) as executor:
        future_to_key = {
            executor.submit(_fetch_single_metric, key, sql): key
            for key, sql in METRIC_SQL.items()
        }
        for future in as_completed(future_to_key):
            key, value = future.result()
            metrics[key] = value
    return metrics


def fetch_trends() -> list[dict[str, Any]]:
    """执行招聘趋势查询，返回按月的 {month, value} 列表。

    Returns:
        list[dict]: 每项含 month(str) 与 value(int)。
    """
    rows = fetch_rows(SQL_TRENDS)
    return [{"month": r["month"], "value": int(r["value"])} for r in rows]


def _fetch_single_distribution(
    key: str, sql: str
) -> tuple[str, list[dict[str, Any]]]:
    """执行单个分布查询，供线程池并行调用。"""
    rows = fetch_rows(sql)
    return key, [{"label": r["label"], "value": int(r["value"])} for r in rows]


def fetch_distributions() -> dict[str, list[dict[str, Any]]]:
    """并行执行 5 组分布查询，返回 {分布名: [{label, value}, ...]}。

    Returns:
        dict[str, list[dict]]: 每组为 {label(str), value(int)} 列表。
    """
    result: dict[str, list[dict[str, Any]]] = {}
    with ThreadPoolExecutor(max_workers=3) as executor:
        future_to_key = {
            executor.submit(_fetch_single_distribution, key, sql): key
            for key, sql in DISTRIBUTION_SQL.items()
        }
        for future in as_completed(future_to_key):
            key, items = future.result()
            result[key] = items
    return result
