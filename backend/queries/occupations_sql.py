"""职业匹配分析页 SQL 口径层。

对 public.occupation_detail_matches 的职业识别结果做 7 张静态聚合：
职业大类/中类/小类分布、职业细类 Top15、匹配成功率、Top1 分数直方、平台×大类结构对比。
其中匹配置信度以 public.recruitment_jobs_normalized（全部招聘岗位）为分母，按 top1_score
三档（≥0.7 高/≥0.5 中/<0.5 低）统计；其余 6 图统计 occupation_detail_matches。
本页无用户入参，全部 SQL 为受信常量字符串（无用户输入注入面；阈值为受信模块常量）。

中类/小类中文名称走 occ_dict_unified 的 class_backbone 行：用结果表 occupation_code
去横线后的数字前缀（中类 3 位、小类 5 位）匹配 class_backbone 的「职业代码」（已实测，
2026-06-29）。结果表自带的 大类/中类/小类/细类 列与 occupation_leaf 行的这些列均为空。
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any

from db import fetch_rows

# 8 大类映射：逐字复用总览 overview_sql.py:SQL_DIST_OCCUPATION 已验证的口径，
# 保证图 1 与图 7 与总览页大类口径完全一致。别名用 m（occupation_detail_matches）。
CASE_OCCUPATION_MAJOR = (
    "CASE LEFT(m.occupation_code, 1) "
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

# 结构图统一口径：仅统计成功匹配且有职业编码的记录
WHERE_MATCHED = (
    "m.is_matched IS TRUE "
    "AND m.occupation_code IS NOT NULL "
    "AND m.occupation_code <> ''"
)

# 物化视图映射：全部预计算，毫秒级查询。
_OCC_MV = "public.mv_dash_occ_{name}"

SQL_DIST_MAJOR = f"SELECT label, value FROM {_OCC_MV.format(name='major')} ORDER BY value DESC"
SQL_DIST_MEDIUM = f"SELECT label, value FROM {_OCC_MV.format(name='medium')} ORDER BY value DESC"
SQL_DIST_MINOR = f"SELECT label, value FROM {_OCC_MV.format(name='minor')} ORDER BY value DESC"
SQL_DIST_DETAIL = f"SELECT label, value FROM {_OCC_MV.format(name='detail')} ORDER BY value DESC"
SQL_MATCH_RATE = f"SELECT label, value FROM {_OCC_MV.format(name='match_rate')} ORDER BY value DESC"
SQL_SCORE_HIST = f"SELECT bucket, value FROM {_OCC_MV.format(name='score_hist')} ORDER BY bucket"
SQL_PLATFORM_STRUCTURE = f"SELECT platform, major, value FROM {_OCC_MV.format(name='platform')} ORDER BY platform, value DESC"

# 5 个「统一 label/value」分布图（图1-5），并行 fetch 后统一塑形
DISTRIBUTION_SQL: dict[str, str] = {
    "major": SQL_DIST_MAJOR,
    "medium_top": SQL_DIST_MEDIUM,
    "minor_top": SQL_DIST_MINOR,
    "detail_top": SQL_DIST_DETAIL,
    "match_rate": SQL_MATCH_RATE,
}

# 全部 7 条 SQL（含异形的图6桶号、图7长表），供并行 fetch 与 EXPLAIN 测试遍历
ALL_SQL: dict[str, str] = {
    **DISTRIBUTION_SQL,
    "score_hist": SQL_SCORE_HIST,
    "platform_structure": SQL_PLATFORM_STRUCTURE,
}


def _buckets_to_labeled_hist(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """把 width_bucket 的桶号行转成固定 20 项有序区间直方。

    width_bucket(score, 0, 1, 20) 正常返回 1..20；理论上分数恒在 [0,1]，
    但 <0 会落 0 桶、>=1.0 会落 21 桶，分别折叠进首/末桶以防丢数。
    缺失桶零填充，保证前端恒有 20 项升序柱。

    Args:
        rows: 形如 [{"bucket": int, "value": int}, ...]，桶号可能含 0 与 21。

    Returns:
        list[dict]: 20 项 [{"label": "0.00-0.05", "value": n}, ...]，按区间升序。
    """
    counts = {b: 0 for b in range(1, 21)}
    for r in rows:
        bucket = int(r["bucket"])
        if bucket <= 0:
            bucket = 1
        elif bucket >= 21:
            bucket = 20
        counts[bucket] += int(r["value"])
    return [
        {"label": f"{(b - 1) * 0.05:.2f}-{b * 0.05:.2f}", "value": counts[b]}
        for b in range(1, 21)
    ]


def fetch_distributions() -> dict[str, Any]:
    """并行执行 7 条聚合 SQL 并组装为可序列化字典。

    用 ThreadPoolExecutor 并发跑全部 7 条（同 overview_sql 模式）；
    5 个统一图塑形为 {label,value}，图6 桶号转区间标签 + 零填充，图7 保留长表。
    注意：本函数会触发千万级全表聚合（冷查询数秒级），仅由 service 缓存/预热调用，
    禁止在单元测试中直接调用。

    Returns:
        dict: {
            "major"|"medium_top"|"minor_top"|"detail_top"|"match_rate": list[{label,value}],
            "score_hist": list[{label,value}]（20 项有序）,
            "platform_structure": list[{platform,major,value}],
        }
    """
    raw: dict[str, list[dict[str, Any]]] = {}
    with ThreadPoolExecutor(max_workers=7) as executor:
        futures = {executor.submit(fetch_rows, sql): key for key, sql in ALL_SQL.items()}
        for future in as_completed(futures):
            key = futures[future]
            raw[key] = future.result()

    results: dict[str, Any] = {
        key: [{"label": r["label"], "value": int(r["value"])} for r in raw[key]]
        for key in DISTRIBUTION_SQL
    }
    results["score_hist"] = _buckets_to_labeled_hist(raw["score_hist"])
    results["platform_structure"] = [
        {"platform": r["platform"], "major": r["major"], "value": int(r["value"])}
        for r in raw["platform_structure"]
    ]
    return results
