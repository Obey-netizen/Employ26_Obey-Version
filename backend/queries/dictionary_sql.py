"""数据字典页：静态指标口径 + 动态库结构查询。

静态口径随版本以 Python 常量维护；动态结构查 information_schema.columns 与
pg_class.reltuples，仅返回 allowlist 中的 16 张核心表。所有查询只读，无 DDL。
"""

from __future__ import annotations

from typing import Any

from db import fetch_rows

# 16 张核心表 allowlist（schema, table）
TABLE_ALLOWLIST: list[tuple[str, str]] = [
    ("public", "recruitment_jobs_normalized"),
    ("public", "job_description_parsed"),
    ("public", "occupation_detail_matches"),
    ("public", "round2_skill_extraction_v3"),
    ("public", "skill_extraction_v3_results"),
    ("public", "occ_dict_unified"),
    ("public", "occ_dict_detailed"),
    ("public", "jd_raw"),
    ("public", "match_training_features"),
    ("public", "rag_match_results_v2"),
    ("annotations", "label_studio_tasks_v2"),
    ("annotations", "label_studio_annotations_v2"),
    ("annotations", "v_label_studio_task_annotations_v2"),
    ("51job", "raw_data"),
    ("Liepin", "raw_data"),
    ("Zhilian", "raw_data"),
]

TABLE_DESCRIPTIONS: dict[tuple[str, str], str] = {
    ("public", "recruitment_jobs_normalized"): "招聘统一规范层：三平台字段归一化后的主表。",
    ("public", "job_description_parsed"): "岗位描述解析特征层：职责/要求切分结果。",
    ("public", "occupation_detail_matches"): "职业细类识别结果：每条招聘记录的最佳匹配职业。",
    ("public", "round2_skill_extraction_v3"): "技能抽取第二轮校验/gold子集（约1.8万条，已归档）。",
    ("public", "skill_extraction_v3_results"): "技能抽取 V3 正式结果表（硬技能+软技能结构化）。",
    ("public", "occ_dict_unified"): "统一职业词典，用于职业大类/中类/小类名称回溯。",
    ("public", "occ_dict_detailed"): "职业大典细类词典。",
    ("public", "jd_raw"): "历史原始 JD 样本。",
    ("public", "match_training_features"): "职业匹配训练特征。",
    ("public", "rag_match_results_v2"): "RAG 匹配结果。",
    ("annotations", "label_studio_tasks_v2"): "第二轮标注任务主表。",
    ("annotations", "label_studio_annotations_v2"): "第二轮标注明细表。",
    ("annotations", "v_label_studio_task_annotations_v2"): "标注任务与标注明细联查视图。",
    ("51job", "raw_data"): "51job 原始招聘数据。",
    ("Liepin", "raw_data"): "猎聘原始招聘数据。",
    ("Zhilian", "raw_data"): "智联原始招聘数据。",
}

COLUMN_DESCRIPTIONS: dict[tuple[str, str, str], str] = {
    ("public", "recruitment_jobs_normalized", "recruitment_record_id"): "招聘记录唯一标识（UUID）",
    ("public", "recruitment_jobs_normalized", "source_platform"): "数据来源平台：51job / Liepin / Zhilian",
    ("public", "recruitment_jobs_normalized", "work_city"): "工作城市原始文本",
    ("public", "recruitment_jobs_normalized", "job_title"): "岗位名称",
    ("public", "recruitment_jobs_normalized", "publish_date"): "发布时间（YYYY-MM-DD 文本）",
    ("public", "recruitment_jobs_normalized", "education_requirement_raw"): "学历要求原始文本",
    ("public", "recruitment_jobs_normalized", "experience_requirement_raw"): "经验要求原始文本",
    ("public", "recruitment_jobs_normalized", "company_industry_raw"): "公司行业原始文本",
    ("public", "recruitment_jobs_normalized", "company_size_raw"): "公司规模原始文本",
    ("public", "recruitment_jobs_normalized", "job_description_raw"): "岗位描述原始文本",
    ("public", "recruitment_jobs_normalized", "salary_raw"): "薪资原始文本",
    ("public", "recruitment_jobs_normalized", "company_name"): "公司名称",
    ("public", "occupation_detail_matches", "recruitment_record_id"): "招聘记录唯一标识",
    ("public", "occupation_detail_matches", "occupation_code"): "职业大典细类编码",
    ("public", "occupation_detail_matches", "occupation_title"): "职业大典细类名称",
    ("public", "occupation_detail_matches", "top1_score"): "Top1 匹配分数",
    ("public", "occupation_detail_matches", "is_matched"): "是否匹配（检索恒取 Top1，当前恒为 TRUE）",
    ("public", "round2_skill_extraction_v3", "recruitment_record_id"): "招聘记录唯一标识",
    ("public", "round2_skill_extraction_v3", "task_id"): "标注任务 ID",
    ("public", "round2_skill_extraction_v3", "hard_skills"): "硬技能 JSONB 数组",
    ("public", "round2_skill_extraction_v3", "hard_skill_count"): "硬技能数量",
    ("public", "round2_skill_extraction_v3", "soft_skills"): "软技能 JSONB 数组（含大五维度）",
    ("public", "round2_skill_extraction_v3", "soft_skill_count"): "软技能数量",
    ("annotations", "label_studio_tasks_v2", "id"): "任务主键",
    ("annotations", "label_studio_tasks_v2", "recruitment_record_id"): "回填后的招聘记录标识",
    ("annotations", "label_studio_tasks_v2", "sample_source"): "样本来源",
    ("annotations", "label_studio_annotations_v2", "task_id"): "关联任务 ID",
    ("annotations", "label_studio_annotations_v2", "annotator_id"): "标注员 ID",
    ("annotations", "label_studio_annotations_v2", "choice_code"): "标准化选择（A-E / NONE）",
    ("annotations", "label_studio_annotations_v2", "lead_time_sec"): "标注耗时（秒）",
}

METRIC_GROUPS: list[dict[str, Any]] = [
    {
        "page": "总览",
        "metrics": [
            {
                "key": "total_jobs",
                "name": "招聘记录总数",
                "definition": "public.recruitment_jobs_normalized 的精确行数",
                "source": "COUNT(*) FROM public.recruitment_jobs_normalized",
            },
            {
                "key": "platform_count",
                "name": "数据来源平台数量",
                "definition": "来源平台去重计数",
                "source": "COUNT(DISTINCT source_platform) FROM public.recruitment_jobs_normalized",
            },
            {
                "key": "city_count",
                "name": "覆盖城市数量",
                "definition": "非空工作城市去重计数",
                "source": "COUNT(DISTINCT work_city) FROM public.recruitment_jobs_normalized WHERE work_city IS NOT NULL AND work_city <> ''",
            },
            {
                "key": "job_title_count",
                "name": "岗位数量",
                "definition": "岗位名称去重计数",
                "source": "COUNT(DISTINCT job_title) FROM public.recruitment_jobs_normalized",
            },
            {
                "key": "parsed_count",
                "name": "已解析岗位描述数量",
                "definition": "job_description_parsed 按 recruitment_record_id 去重计数（排除同源记录多版解析）",
                "source": "COUNT(DISTINCT recruitment_record_id) FROM public.job_description_parsed",
                "notes": "去重后数量 ≤ 招聘记录总数",
            },
            {
                "key": "skill_count",
                "name": "已完成技能抽取数量",
                "definition": "全量 V3 技能抽取结果表行数",
                "source": "pg_class.reltuples FROM public.skill_extraction_v3_results",
            },
            {
                "key": "match_count",
                "name": "已完成职业匹配数量",
                "definition": "职业匹配结果表行数",
                "source": "COUNT(*) FROM public.occupation_detail_matches",
            },
            {
                "key": "annotation_task_count",
                "name": "标注任务数量",
                "definition": "标注联查视图中任务去重计数",
                "source": "COUNT(DISTINCT task_id) FROM annotations.v_label_studio_task_annotations_v2",
            },
            {
                "key": "platform_dist",
                "name": "各平台招聘数量分布",
                "definition": "按 source_platform 分组计数",
                "source": "public.recruitment_jobs_normalized",
            },
            {
                "key": "city_top15",
                "name": "城市招聘数量 Top15",
                "definition": "按 work_city 分组计数，取前 15",
                "source": "public.recruitment_jobs_normalized",
            },
            {
                "key": "occupation_major_dist",
                "name": "职业大类招聘数量分布",
                "definition": "按 occupation_code 首位映射到 8 个大类",
                "source": "public.occupation_detail_matches",
            },
            {
                "key": "hard_skill_top15",
                "name": "硬技能需求 Top15",
                "definition": "展开全量 V3 硬技能数组的 name 后分组计数，取前 15",
                "source": "public.skill_extraction_v3_results.hard_skills[].name",
            },
            {
                "key": "soft_skill_dimension_dist",
                "name": "软技能维度分布",
                "definition": "展开全量 V3 软技能数组的 dimension 后分组计数",
                "source": "public.skill_extraction_v3_results.soft_skills[].dimension",
                "notes": "大五人格维度",
            },
            {
                "key": "trends",
                "name": "招聘趋势（按月）",
                "definition": "按 publish_date 截断到月后计数",
                "source": "public.recruitment_jobs_normalized",
            },
        ],
    },
    {
        "page": "招聘数据分析",
        "metrics": [
            {
                "key": "platform_dist",
                "name": "按平台统计招聘数量",
                "definition": "按 source_platform 分组计数",
                "source": "public.recruitment_jobs_normalized",
            },
            {
                "key": "city_top",
                "name": "按城市统计招聘数量 Top15",
                "definition": "按 work_city 分组计数，取前 15",
                "source": "public.recruitment_jobs_normalized",
            },
            {
                "key": "education_dist",
                "name": "按学历要求统计分布",
                "definition": "对 education_requirement_raw 做归一化 CASE 分桶：不限/高中中专中技/大专/本科/硕士/博士/其他",
                "source": "public.recruitment_jobs_normalized.education_requirement_raw",
            },
            {
                "key": "experience_dist",
                "name": "按经验要求统计分布",
                "definition": "对 experience_requirement_raw 做归一化 CASE 分桶：范围档优先于单值档",
                "source": "public.recruitment_jobs_normalized.experience_requirement_raw",
            },
            {
                "key": "industry_top",
                "name": "按公司行业统计 Top15",
                "definition": "按 company_industry_raw 分组计数，取前 15",
                "source": "public.recruitment_jobs_normalized.company_industry_raw",
            },
            {
                "key": "company_size_dist",
                "name": "按公司规模统计分布",
                "definition": "对 company_size_raw 做最佳努力 CASE 分桶",
                "source": "public.recruitment_jobs_normalized.company_size_raw",
            },
            {
                "key": "trends",
                "name": "按发布时间展示趋势",
                "definition": "按 publish_date 截断到月后计数",
                "source": "public.recruitment_jobs_normalized",
            },
            {
                "key": "total_filtered",
                "name": "筛选结果总数",
                "definition": "应用当前筛选条件后的精确 COUNT(*)",
                "source": "public.recruitment_jobs_normalized",
            },
        ],
    },
    {
        "page": "职业匹配分析",
        "metrics": [
            {
                "key": "major_dist",
                "name": "职业大类分布",
                "definition": "按 occupation_code 首位映射到 8 个大类",
                "source": "public.occupation_detail_matches",
            },
            {
                "key": "medium_top",
                "name": "职业中类分布 Top15",
                "definition": "occupation_code 去横线后取前 3 位，JOIN occ_dict_unified 取中类名",
                "source": "public.occupation_detail_matches JOIN public.occ_dict_unified",
            },
            {
                "key": "minor_top",
                "name": "职业小类分布 Top15",
                "definition": "occupation_code 去横线后取前 5 位，JOIN occ_dict_unified 取小类名",
                "source": "public.occupation_detail_matches JOIN public.occ_dict_unified",
            },
            {
                "key": "detail_top",
                "name": "职业细类 Top15",
                "definition": "按 occupation_title 分组计数，取前 15",
                "source": "public.occupation_detail_matches",
            },
            {
                "key": "match_rate",
                "name": "职业匹配成功率",
                "definition": "以 recruitment_jobs_normalized 为分母，LEFT JOIN 职业匹配结果，top1_score >= 0.7 记为已匹配",
                "source": "public.recruitment_jobs_normalized LEFT JOIN public.occupation_detail_matches",
                "notes": "is_matched 字段因恒取 Top1 无区分度，故改用 top1_score 置信度口径",
            },
            {
                "key": "score_hist",
                "name": "Top1 匹配分数分布",
                "definition": "width_bucket(top1_score, 0, 1, 20) 生成 20 个等宽区间后计数",
                "source": "public.occupation_detail_matches",
            },
            {
                "key": "platform_structure",
                "name": "不同平台的职业结构对比",
                "definition": "source_platform × 职业大类 交叉计数长表",
                "source": "public.occupation_detail_matches",
            },
        ],
    },
    {
        "page": "技能需求分析",
        "metrics": [
            {
                "key": "hard_top",
                "name": "硬技能 Top15",
                "definition": "展开 hard_skills[].name 后分组计数，取前 15",
                "source": "public.skill_extraction_v3_results",
                "notes": "全量 V3 技能抽取结果",
            },
            {
                "key": "hard_category",
                "name": "硬技能类别分布",
                "definition": "展开 hard_skills[].category 后按 8 类中文名分组计数",
                "source": "public.skill_extraction_v3_results",
                "notes": "编程语言/框架/数据库/工具/办公软件/设备仪器/工艺流程/资格证书/其他",
            },
            {
                "key": "hard_by_major",
                "name": "不同职业大类下的硬技能类别分布",
                "definition": "JOIN occupation_detail_matches 取大类 × 硬技能类别 交叉计数",
                "source": "public.skill_extraction_v3_results JOIN public.occupation_detail_matches",
            },
            {
                "key": "hard_by_city",
                "name": "不同城市的硬技能需求对比",
                "definition": "JOIN recruitment_jobs_normalized 取 Top8 城市 × 硬技能类别 交叉计数",
                "source": "public.skill_extraction_v3_results JOIN public.recruitment_jobs_normalized",
            },
            {
                "key": "hard_count_hist",
                "name": "单岗位硬技能数量分布",
                "definition": "hard_skill_count 频次直方，>=10 合并为「10+」",
                "source": "public.skill_extraction_v3_results",
            },
            {
                "key": "soft_top",
                "name": "软技能 Top15",
                "definition": "展开 soft_skills[].name 后分组计数，取前 15",
                "source": "public.skill_extraction_v3_results",
            },
            {
                "key": "soft_dimension",
                "name": "大五人格维度分布",
                "definition": "展开 soft_skills[].dimension 后按 5 维中文名分组计数",
                "source": "public.skill_extraction_v3_results",
                "notes": "开放性/尽责性/外向性/宜人性/神经质",
            },
            {
                "key": "soft_by_major",
                "name": "不同职业大类下的软技能维度对比",
                "definition": "JOIN occupation_detail_matches 取大类 × 软技能维度 交叉计数",
                "source": "public.skill_extraction_v3_results JOIN public.occupation_detail_matches",
            },
            {
                "key": "soft_count_hist",
                "name": "单岗位软技能数量分布",
                "definition": "soft_skill_count 频次直方，>=10 合并为「10+」",
                "source": "public.skill_extraction_v3_results",
            },
            {
                "key": "total_samples",
                "name": "技能分析样本总数",
                "definition": "hard_count_hist 各桶之和",
                "source": "public.skill_extraction_v3_results",
                "notes": "全量 V3 技能抽取结果",
            },
        ],
    },
    {
        "page": "标注分析",
        "metrics": [
            {
                "key": "choice_dist",
                "name": "候选 A-E 与 NONE 选择分布",
                "definition": "按 choice_code 分组计数（仅 annotation_id 非空且 choice_code 非空）",
                "source": "annotations.v_label_studio_task_annotations_v2",
            },
            {
                "key": "annotator_dist",
                "name": "不同标注员标注数量",
                "definition": "按 annotator_id 分组计数",
                "source": "annotations.v_label_studio_task_annotations_v2",
            },
            {
                "key": "lead_time_hist",
                "name": "标注耗时分布",
                "definition": "lead_time_sec 按 ≤15秒/15-30秒/30-60秒/1-2分钟/2-5分钟/>5分钟 分桶",
                "source": "annotations.v_label_studio_task_annotations_v2",
            },
            {
                "key": "sample_source_dist",
                "name": "不同样本来源的标注分布",
                "definition": "sample_source × {任务数, 标注数} 长表",
                "source": "annotations.v_label_studio_task_annotations_v2",
            },
            {
                "key": "validation_choice",
                "name": "验证集与主样本集对比",
                "definition": "is_validation × choice_code 交叉计数长表",
                "source": "annotations.v_label_studio_task_annotations_v2",
            },
            {
                "key": "task_coverage",
                "name": "有标注与无标注任务数量",
                "definition": "每任务 annotation_id 计数：0/1/≥2 分别归入无标注/单标注/多标注",
                "source": "annotations.v_label_studio_task_annotations_v2",
            },
            {
                "key": "total_tasks",
                "name": "标注任务总数",
                "definition": "task_coverage 各桶之和",
                "source": "annotations.v_label_studio_task_annotations_v2",
            },
            {
                "key": "total_annotations",
                "name": "标注明细总数",
                "definition": "choice_dist 各选项之和（仅 choice 非空标注明细）",
                "source": "annotations.v_label_studio_task_annotations_v2",
                "notes": "严格为 choice_code 非空的标注明细数，非全部标注行",
            },
        ],
    },
    {
        "page": "数据明细查询",
        "metrics": [
            {
                "key": "recruitment_record_id",
                "name": "招聘记录 ID",
                "definition": "唯一标识一条招聘记录",
                "source": "public.recruitment_jobs_normalized.recruitment_record_id",
            },
            {
                "key": "source_platform",
                "name": "平台",
                "definition": "数据来源平台",
                "source": "public.recruitment_jobs_normalized.source_platform",
            },
            {
                "key": "work_city",
                "name": "城市",
                "definition": "工作城市原始文本",
                "source": "public.recruitment_jobs_normalized.work_city",
            },
            {
                "key": "job_title",
                "name": "岗位名称",
                "definition": "关键词搜索仅匹配该字段",
                "source": "public.recruitment_jobs_normalized.job_title",
            },
            {
                "key": "publish_date",
                "name": "发布时间",
                "definition": "默认排序字段，降序",
                "source": "public.recruitment_jobs_normalized.publish_date",
            },
            {
                "key": "education_requirement_raw",
                "name": "学历要求",
                "definition": "原始文本列",
                "source": "public.recruitment_jobs_normalized.education_requirement_raw",
            },
            {
                "key": "experience_requirement_raw",
                "name": "经验要求",
                "definition": "原始文本列",
                "source": "public.recruitment_jobs_normalized.experience_requirement_raw",
            },
            {
                "key": "occupation_title",
                "name": "职业识别结果",
                "definition": "未匹配时展示「未匹配」",
                "source": "public.occupation_detail_matches.occupation_title",
            },
            {
                "key": "hard_skill_count",
                "name": "硬技能数量",
                "definition": "来自全量 V3 技能抽取",
                "source": "public.skill_extraction_v3_results.hard_skill_count",
            },
            {
                "key": "soft_skill_count",
                "name": "软技能数量",
                "definition": "来自全量 V3 技能抽取",
                "source": "public.skill_extraction_v3_results.soft_skill_count",
            },
            {
                "key": "filters",
                "name": "筛选维度",
                "definition": "平台、城市、学历、经验、行业、开始日期、结束日期",
                "source": "public.recruitment_jobs_normalized",
            },
            {
                "key": "pagination",
                "name": "分页策略",
                "definition": "筛选优先 + OFFSET 分页；有筛选时精确 COUNT，无筛选时用 pg_class.reltuples 估算",
                "source": "public.recruitment_jobs_normalized",
            },
            {
                "key": "export",
                "name": "CSV 导出",
                "definition": "导出当前筛选与排序下的前 5 万行，UTF-8 BOM + 中文表头",
                "source": "public.recruitment_jobs_normalized + 关联表",
            },
        ],
    },
]

SQL_COLUMNS_TEMPLATE = (
    "SELECT c.table_schema AS schema, c.table_name AS table, "
    "c.column_name AS column, c.data_type AS data_type, c.is_nullable AS is_nullable "
    "FROM information_schema.columns c "
    "WHERE {table_filter} "
    "ORDER BY c.table_schema, c.table_name, c.ordinal_position"
)

SQL_ROW_COUNTS_TEMPLATE = (
    "SELECT n.nspname AS schema, c.relname AS table, c.reltuples::bigint AS approx_rows "
    "FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace "
    "WHERE {table_filter}"
)


def _table_filter(tables: list[tuple[str, str]]) -> str:
    """把 allowlist 表对转成受信的 (schema, table) IN (...) 子句。"""
    pairs = ", ".join(f"('{s}', '{t}')" for s, t in tables)
    return f"(table_schema, table_name) IN ({pairs})"


def _pg_table_filter(tables: list[tuple[str, str]]) -> str:
    """把 allowlist 表对转成受信的 pg_class/pg_namespace IN (...) 子句。"""
    pairs = ", ".join(f"('{s}', '{t}')" for s, t in tables)
    return f"(n.nspname, c.relname) IN ({pairs})"


def fetch_dictionary() -> dict[str, Any]:
    """返回静态指标口径 + 动态库结构字典。

    Returns:
        dict: {"metric_groups": METRIC_GROUPS, "tables": [TableEntry dict, ...]}。
    """
    table_filter = _table_filter(TABLE_ALLOWLIST)
    pg_filter = _pg_table_filter(TABLE_ALLOWLIST)

    col_rows = fetch_rows(SQL_COLUMNS_TEMPLATE.replace("{table_filter}", table_filter))
    count_rows = fetch_rows(SQL_ROW_COUNTS_TEMPLATE.replace("{table_filter}", pg_filter))

    counts: dict[tuple[str, str], int] = {}
    for r in count_rows:
        key = (r["schema"], r["table"])
        value = int(r["approx_rows"])
        counts[key] = value if value >= 0 else None  # type: ignore[assignment]

    tables: dict[tuple[str, str], dict[str, Any]] = {}
    for r in col_rows:
        key = (r["schema"], r["table"])
        if key not in tables:
            tables[key] = {
                "schema": r["schema"],
                "table": r["table"],
                "description": TABLE_DESCRIPTIONS.get(key, ""),
                "approx_rows": counts.get(key),
                "columns": [],
            }
        col_key = (*key, r["column"])
        tables[key]["columns"].append(
            {
                "name": r["column"],
                "data_type": r["data_type"],
                "is_nullable": r["is_nullable"],
                "description": COLUMN_DESCRIPTIONS.get(col_key),
            }
        )

    return {"metric_groups": METRIC_GROUPS, "tables": list(tables.values())}
