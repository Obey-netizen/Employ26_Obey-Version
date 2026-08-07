"""标注分析页（仪表盘第 5 页）的 SQL 口径与并行取数。

选择分布数据源为 public.labeling_result_combined（全量 DeepSeek 标注，约 1052 万行）；
其余标注流程指标（标注员/耗时/样本来源/验证对比/任务覆盖）数据源为
annotations.v_label_studio_task_annotations_v2（约 1.9 万行）。
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any

from db import fetch_rows

# 标注合并视图（CLAUDE.md §5 钦定的标注查询入口；本页全部 SQL 只扫该视图）
_VIEW = "annotations.v_label_studio_task_annotations_v2"

# 图1 候选选择分布（饼图）—— 全量 DeepSeek 标注（1052 万条），物化视图
SQL_CHOICE = "SELECT label, value FROM public.mv_dash_annot_choice ORDER BY value DESC"

# 图2 标注员标注数量（水平条；25 人降序；'标注员'||id 生成中文标签，依赖分组键 annotator_id）
SQL_ANNOTATOR = (
    "SELECT '标注员' || annotator_id::text AS label, COUNT(*) AS value "
    f"FROM {_VIEW} "
    "WHERE annotation_id IS NOT NULL AND annotator_id IS NOT NULL "
    "GROUP BY annotator_id ORDER BY value DESC"
)

# 图3 标注耗时分布（纵向直方；6 桶，bucket_index 显式排序，末桶折叠 66h 离群值）
SQL_LEAD_TIME = (
    "SELECT bucket_index, label, COUNT(*) AS value FROM ( "
    "SELECT "
    "CASE "
    "WHEN lead_time_sec <= 15 THEN 0 WHEN lead_time_sec <= 30 THEN 1 "
    "WHEN lead_time_sec <= 60 THEN 2 WHEN lead_time_sec <= 120 THEN 3 "
    "WHEN lead_time_sec <= 300 THEN 4 ELSE 5 "
    "END AS bucket_index, "
    "CASE "
    "WHEN lead_time_sec <= 15 THEN '≤15秒' WHEN lead_time_sec <= 30 THEN '15–30秒' "
    "WHEN lead_time_sec <= 60 THEN '30–60秒' WHEN lead_time_sec <= 120 THEN '1–2分钟' "
    "WHEN lead_time_sec <= 300 THEN '2–5分钟' ELSE '>5分钟' "
    "END AS label "
    f"FROM {_VIEW} "
    "WHERE annotation_id IS NOT NULL AND lead_time_sec IS NOT NULL "
    ") s GROUP BY bucket_index, label ORDER BY bucket_index"
)

# 图4 样本来源分布（分组柱；来源 × {任务数, 标注数} 长表；单条 UNION ALL）
SQL_SOURCE = (
    "SELECT sample_source AS source, '任务数' AS series, COUNT(DISTINCT task_id) AS value "
    f"FROM {_VIEW} WHERE sample_source IS NOT NULL GROUP BY sample_source "
    "UNION ALL "
    "SELECT sample_source AS source, '标注数' AS series, "
    "COUNT(*) FILTER (WHERE annotation_id IS NOT NULL) AS value "
    f"FROM {_VIEW} WHERE sample_source IS NOT NULL GROUP BY sample_source "
    "ORDER BY 1, 2"
)

# 图5 验证集 vs 主样本集（堆叠柱；cohort × choice_code 长表）
SQL_VALIDATION = (
    "SELECT CASE WHEN is_validation THEN '验证集' ELSE '主样本集' END AS cohort, "
    "choice_code AS series, COUNT(*) AS value "
    f"FROM {_VIEW} "
    "WHERE annotation_id IS NOT NULL AND choice_code IS NOT NULL "
    "GROUP BY 1, 2 ORDER BY 1, 2"
)

# 图6 任务标注覆盖（纵向三柱；任务粒度，bucket_index 排序）
SQL_TASK_COVERAGE = (
    "SELECT bucket_index, label, COUNT(*) AS value FROM ( "
    "SELECT "
    "CASE WHEN c = 0 THEN 0 WHEN c = 1 THEN 1 ELSE 2 END AS bucket_index, "
    "CASE WHEN c = 0 THEN '无标注' WHEN c = 1 THEN '单标注' ELSE '多标注(≥2)' END AS label "
    "FROM ( "
    f"SELECT task_id, COUNT(annotation_id) AS c FROM {_VIEW} GROUP BY task_id "
    ") per_task "
    ") s GROUP BY bucket_index, label ORDER BY bucket_index"
)

# 简单 label/value 分布
SIMPLE_SQL: dict[str, str] = {
    "choice_dist": SQL_CHOICE,
    "annotator_dist": SQL_ANNOTATOR,
}
# 有序桶（SQL 内含 bucket_index 排序，输出取 label/value）
ORDERED_SQL: dict[str, str] = {
    "lead_time_hist": SQL_LEAD_TIME,
    "task_coverage": SQL_TASK_COVERAGE,
}
# 长表（group × series）
BREAKDOWN_SQL: dict[str, str] = {
    "sample_source_dist": SQL_SOURCE,     # 分组柱：source × {任务数,标注数}
    "validation_choice": SQL_VALIDATION,  # 堆叠柱：cohort × choice_code
}
# 全部 6 条，供并行 fetch 与 EXPLAIN 测试遍历
ALL_SQL: dict[str, str] = {**SIMPLE_SQL, **ORDERED_SQL, **BREAKDOWN_SQL}


def fetch_distributions() -> dict[str, Any]:
    """并行执行 6 条聚合 SQL 并组装为可序列化字典。

    用 ThreadPoolExecutor 并发跑全部 6 条（同 skills_sql 模式）；2 个简单图与 2 个有序桶图
    塑形为 {label,value}（有序桶依赖 SQL 的 ORDER BY bucket_index 已排好序），2 个长表分别保留
    {source/cohort, series, value}；total_annotations 由 choice_dist 求和派生（choice 非空即标注明细），
    total_tasks 由 task_coverage 求和派生（每任务恰落一桶）。
    注意：本函数会触发对标注视图（约 1.9 万行）的多次聚合，仅由 service 缓存/预热调用，
    禁止在单元测试中直接调用。

    Returns:
        dict: {
            "choice_dist"|"annotator_dist"|"lead_time_hist"|"task_coverage": list[{label,value}],
            "sample_source_dist": list[{source,series,value}],
            "validation_choice": list[{cohort,series,value}],
            "total_tasks": int, "total_annotations": int,
        }
    """
    raw: dict[str, list[dict[str, Any]]] = {}
    with ThreadPoolExecutor(max_workers=6) as executor:
        futures = {executor.submit(fetch_rows, sql): key for key, sql in ALL_SQL.items()}
        for future in as_completed(futures):
            key = futures[future]
            raw[key] = future.result()

    results: dict[str, Any] = {
        key: [{"label": r["label"], "value": int(r["value"])} for r in raw[key]]
        for key in (*SIMPLE_SQL, *ORDERED_SQL)
    }
    results["sample_source_dist"] = [
        {"source": r["source"], "series": r["series"], "value": int(r["value"])}
        for r in raw["sample_source_dist"]
    ]
    results["validation_choice"] = [
        {"cohort": r["cohort"], "series": r["series"], "value": int(r["value"])}
        for r in raw["validation_choice"]
    ]
    results["total_annotations"] = sum(item["value"] for item in results["choice_dist"])
    results["total_tasks"] = sum(item["value"] for item in results["task_coverage"])
    return results
