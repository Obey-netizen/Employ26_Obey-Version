"""趋势变化分析页 SQL 口径层。支持年/季/月粒度 + 半年/年度比较。"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any

from db import fetch_rows

_TABLE = {
    "year": "mv_dash_trend_{kind}_yearly",
    "quarter": "mv_dash_trend_{kind}_quarterly",
    "month": "mv_dash_trend_{kind}_monthly",
}

SQL_MAJOR_GROWTH_HALF = """
WITH half AS (
  SELECT label,
    CASE WHEN substring(period,6,2)::int <= 6 THEN :year1||'-H1' ELSE :year1||'-H2' END AS half,
    SUM(value) AS total
  FROM public.mv_dash_trend_major_monthly
  WHERE period >= :year1||'-01' AND period <= :year2||'-12'
  GROUP BY 1, 2
),
pivot AS (
  SELECT label,
    MAX(CASE WHEN half = :year1||'-H1' THEN total END) AS h1,
    MAX(CASE WHEN half = :year1||'-H2' THEN total END) AS h2
  FROM half GROUP BY label
)
SELECT label, h1 AS prev, h2 AS curr,
  CASE WHEN h1 > 0 THEN ROUND(((h2 - h1)::numeric / h1) * 100, 1) ELSE NULL END AS growth_pct
FROM pivot WHERE h1 IS NOT NULL AND h2 IS NOT NULL AND h1 > 500
ORDER BY growth_pct DESC
"""


def fetch_trends(granularity: str = "year", growth_mode: str = "year",
                  start: str | None = None, end: str | None = None) -> dict[str, Any]:
    kind_suffix = granularity
    major_tbl = _TABLE[kind_suffix].format(kind="major")
    edu_tbl = _TABLE[kind_suffix].format(kind="edu")
    occ_tbl = _TABLE[kind_suffix].format(kind="occ")
    growth_tbl = _TABLE["year"].format(kind="major")
    occ_growth_tbl = _TABLE["year"].format(kind="occ")

    rows = fetch_rows(f"SELECT DISTINCT period FROM {major_tbl} ORDER BY period")
    if not rows:
        return {"major_trend": [], "edu_trend": [], "occ_trend": [],
                "major_growth": [], "occ_growth": [], "summary": {}}

    all_periods = sorted([r["period"] for r in rows])
    if start and end:
        start_f = start
        end_f = end
        # all periods for summary
        recent = [p for p in all_periods if start <= p <= end]
    elif start:
        start_f = start
        end_f = all_periods[-1]
        recent = [p for p in all_periods if p >= start]
    elif end:
        start_f = all_periods[0]
        end_f = end
        recent = [p for p in all_periods if p <= end]
    else:
        # default: recent 3 years / 8 quarters / 24 months
        if granularity == "month":
            recent = all_periods[-24:] if len(all_periods) >= 24 else all_periods
        elif granularity == "quarter":
            recent = all_periods[-8:] if len(all_periods) >= 8 else all_periods
        else:
            recent = all_periods[-3:] if len(all_periods) >= 3 else all_periods
        start_f = recent[0]
        end_f = all_periods[-1]

    # 增长比较年份从实际选中范围内取
    range_periods = sorted(set(p for p in all_periods if start_f <= p <= end_f))
    range_years = sorted(set(p[:4] for p in range_periods))
    year1 = range_years[-2] if len(range_years) >= 2 else (range_years[-1] if range_years else "2024")
    year2 = range_years[-1] if range_years else "2025"

    params = {"start_f": start_f, "end_f": end_f, "year1": year1, "year2": year2}

    sql_major = f"SELECT period, label, value FROM {major_tbl} WHERE period >= :start_f AND period <= :end_f ORDER BY period, label"
    sql_edu = f"SELECT period, label, value FROM {edu_tbl} WHERE period >= :start_f AND period <= :end_f ORDER BY period, label"
    sql_occ = f"SELECT period, label, value FROM {occ_tbl} WHERE period >= :start_f AND period <= :end_f ORDER BY period, label"

    if growth_mode == "half":
        sql_growth = SQL_MAJOR_GROWTH_HALF
    else:
        sql_growth = f"""
        WITH yearly AS (
          SELECT label, period, SUM(value) AS total FROM {growth_tbl}
          WHERE period IN (:year1, :year2) GROUP BY label, period
        ), pivot AS (
          SELECT label,
            MAX(CASE WHEN period = :year1 THEN total END) AS prev,
            MAX(CASE WHEN period = :year2 THEN total END) AS curr
          FROM yearly GROUP BY label
        )
        SELECT label, prev, curr,
          CASE WHEN prev > 0 THEN ROUND(((curr - prev)::numeric / prev) * 100, 1) ELSE NULL END AS growth_pct
        FROM pivot WHERE prev IS NOT NULL AND curr IS NOT NULL AND prev > 1000
        ORDER BY growth_pct DESC
        """

    # 职业细类增长率（始终用 yearly MV）
    sql_occ_growth = f"""
    WITH yearly AS (
      SELECT label, period, SUM(value) AS total FROM {occ_growth_tbl}
      WHERE period IN (:year1, :year2) GROUP BY label, period
    ), pivot AS (
      SELECT label,
        MAX(CASE WHEN period = :year1 THEN total END) AS prev,
        MAX(CASE WHEN period = :year2 THEN total END) AS curr
      FROM yearly GROUP BY label
    )
    SELECT label, prev, curr,
      CASE WHEN prev > 0 THEN ROUND(((curr - prev)::numeric / prev) * 100, 1) ELSE NULL END AS growth_pct
    FROM pivot WHERE prev IS NOT NULL AND curr IS NOT NULL AND prev > 500
    ORDER BY growth_pct DESC
    """

    all_sql = {
        "major_trend": sql_major, "edu_trend": sql_edu, "occ_trend": sql_occ,
        "major_growth": sql_growth, "occ_growth": sql_occ_growth,
    }

    def _fetch(key: str, sql: str) -> tuple[str, list[dict[str, Any]]]:
        return key, [dict(r) for r in fetch_rows(sql, params)]

    result: dict[str, Any] = {}
    with ThreadPoolExecutor(max_workers=5) as executor:
        futures = {executor.submit(_fetch, k, s): k for k, s in all_sql.items()}
        for future in as_completed(futures):
            key, items = future.result()
            result[key] = items

    # KPI 汇总
    gr = result.get("major_growth", []) or []
    if gr:
        up = sum(1 for g in gr if (g.get("growth_pct") or 0) > 0)
        down = sum(1 for g in gr if (g.get("growth_pct") or 0) < 0)
        pcts = [g["growth_pct"] for g in gr if g.get("growth_pct") is not None]
        med = sorted(pcts)[len(pcts) // 2] if pcts else 0
    else:
        up = down = med = 0

    # 用实际筛选后的数据计算周期数
    actual_periods = sorted(set(d["period"] for d in result.get("major_trend", [])))
    period_label = f"{start_f} → {end_f}" if start_f != end_f else start_f

    result["summary"] = {
        "years_label": period_label,
        "period_count": len(actual_periods),
        "growth_up": up, "growth_down": down, "growth_median": med,
        "comparison": growth_mode,
    }
    return result
