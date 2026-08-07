"""技能需求分析页 SQL 口径层。

全部聚合预计算于 public.mv_dash_skill_* 物化视图中，查询为毫秒级 SELECT。
物化视图由 scripts/create-skill-mvs.sql 创建，定期 REFRESH 刷新数据。
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any

from db import fetch_rows

# 物化视图映射：所有聚合均预计算到 public.mv_dash_skill_*，查询毫秒级。
_MV = "public.mv_dash_{name}"

# 图1 硬技能 Top15
SQL_HARD_TOP = f"SELECT label, value FROM {_MV.format(name='hard_top')} ORDER BY value DESC"

# 图2 硬技能类别分布
SQL_HARD_CATEGORY = f"SELECT label, value FROM {_MV.format(name='hard_category')} ORDER BY value DESC"

# 图3 各职业大类下硬技能类别对比
SQL_HARD_BY_MAJOR = f"SELECT major, series, value FROM {_MV.format(name='hard_by_major')} ORDER BY major, value DESC"

# 图4 各城市硬技能需求对比
SQL_HARD_BY_CITY = f"SELECT city, series, value FROM {_MV.format(name='hard_by_city')} ORDER BY city, value DESC"

# 图5 单岗位硬技能数量分布
SQL_HARD_COUNT = f"SELECT bucket, value FROM {_MV.format(name='hard_count')} ORDER BY bucket"

# 图6 软技能 Top15
SQL_SOFT_TOP = f"SELECT label, value FROM {_MV.format(name='soft_top')} ORDER BY value DESC"

# 图7 大五人格维度分布
SQL_SOFT_DIMENSION = f"SELECT label, value FROM {_MV.format(name='soft_dimension')} ORDER BY value DESC"

# 图8 各职业大类下软技能维度对比
SQL_SOFT_BY_MAJOR = f"SELECT major, series, value FROM {_MV.format(name='soft_by_major')} ORDER BY major, value DESC"

# 图9 单岗位软技能数量分布
SQL_SOFT_COUNT = f"SELECT bucket, value FROM {_MV.format(name='soft_count')} ORDER BY bucket"

# 4 个统一 label/value 分布
SIMPLE_SQL: dict[str, str] = {
    "hard_top": SQL_HARD_TOP,
    "hard_category": SQL_HARD_CATEGORY,
    "soft_top": SQL_SOFT_TOP,
    "soft_dimension": SQL_SOFT_DIMENSION,
}
# 2 个计数直方（raw bucket/value，Service 折叠）
HIST_SQL: dict[str, str] = {
    "hard_count_hist": SQL_HARD_COUNT,
    "soft_count_hist": SQL_SOFT_COUNT,
}
# 3 个长表（major/city × series）
BREAKDOWN_SQL: dict[str, str] = {
    "hard_by_major": SQL_HARD_BY_MAJOR,
    "hard_by_city": SQL_HARD_BY_CITY,
    "soft_by_major": SQL_SOFT_BY_MAJOR,
}
# 全部 9 条，供并行 fetch 与 EXPLAIN 测试遍历
ALL_SQL: dict[str, str] = {**SIMPLE_SQL, **HIST_SQL, **BREAKDOWN_SQL}


def _fold_count_hist(rows: list[dict], cap: int = 10) -> list[dict]:
    """把技能数量频次行折叠为有序直方：0..max_below 零填充，≥cap 合并为「{cap}+」。

    Args:
        rows: 形如 [{"bucket": int, "value": int}, ...]。
        cap: 折叠阈值，默认 10（hard 长尾收口；soft max 5 时不产生「10+」桶）。

    Returns:
        list[dict]: [{"label": "0", "value": n}, ..., {"label": "10+", "value": m}]；
            空输入返回空列表。
    """
    counts: dict[int, int] = {}
    overflow = 0
    max_below = 0
    for r in rows:
        b = int(r["bucket"])
        v = int(r["value"])
        if b >= cap:
            overflow += v
        else:
            counts[b] = counts.get(b, 0) + v
            max_below = max(max_below, b)
    out = [{"label": str(b), "value": counts.get(b, 0)} for b in range(0, max_below + 1)] if counts else []
    if overflow > 0:
        out.append({"label": f"{cap}+", "value": overflow})
    return out


def fetch_distributions() -> dict[str, Any]:
    """并行执行 9 条聚合 SQL 并组装为可序列化字典。

    用 ThreadPoolExecutor 并发跑全部 9 条（同 occupations_sql 模式）；4 个简单图塑形为
    {label,value}，2 个计数图折叠为有序直方，3 个长表保留 {major/city, series, value}；
    total_samples 由 hard_count_hist 之和派生（该列无 NULL，每行恰落一桶 → 和即样本总数）。
    所有聚合走物化视图，毫秒级查询；仅由 service 缓存/预热调用。

    Returns:
        dict: 见模块 docstring 与各图说明（含 total_samples:int）。
    """
    raw: dict[str, list[dict[str, Any]]] = {}
    with ThreadPoolExecutor(max_workers=9) as executor:
        futures = {executor.submit(fetch_rows, sql): key for key, sql in ALL_SQL.items()}
        for future in as_completed(futures):
            key = futures[future]
            raw[key] = future.result()

    results: dict[str, Any] = {
        key: [{"label": r["label"], "value": int(r["value"])} for r in raw[key]]
        for key in SIMPLE_SQL
    }
    results["hard_count_hist"] = _fold_count_hist(raw["hard_count_hist"])
    results["soft_count_hist"] = _fold_count_hist(raw["soft_count_hist"])
    for key in ("hard_by_major", "soft_by_major"):
        results[key] = [
            {"major": r["major"], "series": r["series"], "value": int(r["value"])}
            for r in raw[key]
        ]
    results["hard_by_city"] = [
        {"city": r["city"], "series": r["series"], "value": int(r["value"])}
        for r in raw["hard_by_city"]
    ]
    results["total_samples"] = sum(item["value"] for item in results["hard_count_hist"])
    return results
