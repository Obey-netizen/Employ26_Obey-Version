-- =============================================================
-- 仪表盘技能分析页物化视图
-- 对 skill_extraction_v3_results（1000万行）的 9 条聚合 + 2 条总览
-- 预计算为物化视图，仪表盘查询变为毫秒级 SELECT * FROM mv_*
-- 刷新：REFRESH MATERIALIZED VIEW CONCURRENTLY mv_dash_skill_*;
-- =============================================================

-- 图1: 硬技能 Top 15（skills + overview 共用）
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_hard_top;
CREATE MATERIALIZED VIEW public.mv_dash_hard_top AS
SELECT e->>'name' AS label, COUNT(*) AS value
FROM public.skill_extraction_v3_results AS t
CROSS JOIN LATERAL jsonb_array_elements(
    CASE WHEN jsonb_typeof(t.hard_skills) = 'array' THEN t.hard_skills ELSE '[]'::jsonb END) AS e
WHERE e->>'name' IS NOT NULL AND e->>'name' <> ''
GROUP BY 1 ORDER BY value DESC LIMIT 15;

CREATE UNIQUE INDEX ON public.mv_dash_hard_top (label);

-- 图2: 硬技能类别分布
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_hard_category;
CREATE MATERIALIZED VIEW public.mv_dash_hard_category AS
SELECT
    CASE e->>'category'
        WHEN 'programming_language' THEN '编程语言'
        WHEN 'framework' THEN '框架'
        WHEN 'database' THEN '数据库'
        WHEN 'tool' THEN '工具'
        WHEN 'office' THEN '办公软件'
        WHEN 'equipment' THEN '设备仪器'
        WHEN 'process' THEN '工艺流程'
        WHEN 'certification' THEN '资格证书'
        ELSE '其他' END AS label,
    COUNT(*) AS value
FROM public.skill_extraction_v3_results AS t
CROSS JOIN LATERAL jsonb_array_elements(
    CASE WHEN jsonb_typeof(t.hard_skills) = 'array' THEN t.hard_skills ELSE '[]'::jsonb END) AS e
GROUP BY 1 ORDER BY value DESC;

CREATE UNIQUE INDEX ON public.mv_dash_hard_category (label);

-- 图3: 各职业大类下硬技能类别对比
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_hard_by_major;
CREATE MATERIALIZED VIEW public.mv_dash_hard_by_major AS
SELECT
    CASE LEFT(m.occupation_code, 1)
        WHEN '1' THEN '党的机关、国家机关、群众团体和社会组织、企事业单位负责人'
        WHEN '2' THEN '专业技术人员'
        WHEN '3' THEN '办事人员和有关人员'
        WHEN '4' THEN '社会生产服务和生活服务人员'
        WHEN '5' THEN '农、林、牧、渔业生产及辅助人员'
        WHEN '6' THEN '生产制造及有关人员'
        WHEN '7' THEN '军人'
        WHEN '8' THEN '不便分类的其他从业人员'
        ELSE '未知' END AS major,
    CASE e->>'category'
        WHEN 'programming_language' THEN '编程语言'
        WHEN 'framework' THEN '框架'
        WHEN 'database' THEN '数据库'
        WHEN 'tool' THEN '工具'
        WHEN 'office' THEN '办公软件'
        WHEN 'equipment' THEN '设备仪器'
        WHEN 'process' THEN '工艺流程'
        WHEN 'certification' THEN '资格证书'
        ELSE '其他' END AS series,
    COUNT(*) AS value
FROM public.skill_extraction_v3_results AS t
JOIN public.occupation_detail_matches AS m ON m.recruitment_record_id = t.recruitment_record_id
CROSS JOIN LATERAL jsonb_array_elements(
    CASE WHEN jsonb_typeof(t.hard_skills) = 'array' THEN t.hard_skills ELSE '[]'::jsonb END) AS e
WHERE m.occupation_code IS NOT NULL AND m.occupation_code <> ''
GROUP BY 1, 2 ORDER BY 1, value DESC;

CREATE INDEX ON public.mv_dash_hard_by_major (major, series);

-- 图4: 各城市硬技能需求对比（Top 8 城市 × 类别）
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_hard_by_city;
CREATE MATERIALIZED VIEW public.mv_dash_hard_by_city AS
WITH top_cities AS (
    SELECT r.work_city AS city, COUNT(*) AS n
    FROM public.skill_extraction_v3_results AS t
    JOIN public.recruitment_jobs_normalized AS r ON r.recruitment_record_id = t.recruitment_record_id
    WHERE r.work_city IS NOT NULL AND r.work_city <> ''
    GROUP BY 1 ORDER BY n DESC LIMIT 8
)
SELECT r.work_city AS city,
    CASE e->>'category'
        WHEN 'programming_language' THEN '编程语言'
        WHEN 'framework' THEN '框架'
        WHEN 'database' THEN '数据库'
        WHEN 'tool' THEN '工具'
        WHEN 'office' THEN '办公软件'
        WHEN 'equipment' THEN '设备仪器'
        WHEN 'process' THEN '工艺流程'
        WHEN 'certification' THEN '资格证书'
        ELSE '其他' END AS series,
    COUNT(*) AS value
FROM public.skill_extraction_v3_results AS t
JOIN public.recruitment_jobs_normalized AS r ON r.recruitment_record_id = t.recruitment_record_id
JOIN top_cities tc ON tc.city = r.work_city
CROSS JOIN LATERAL jsonb_array_elements(
    CASE WHEN jsonb_typeof(t.hard_skills) = 'array' THEN t.hard_skills ELSE '[]'::jsonb END) AS e
GROUP BY 1, 2 ORDER BY 1, value DESC;

CREATE INDEX ON public.mv_dash_hard_by_city (city, series);

-- 图5: 单岗位硬技能数量分布
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_hard_count;
CREATE MATERIALIZED VIEW public.mv_dash_hard_count AS
SELECT hard_skill_count AS bucket, COUNT(*) AS value
FROM public.skill_extraction_v3_results
WHERE hard_skill_count IS NOT NULL
GROUP BY 1 ORDER BY 1;

CREATE UNIQUE INDEX ON public.mv_dash_hard_count (bucket);

-- 图6: 软技能 Top 15
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_soft_top;
CREATE MATERIALIZED VIEW public.mv_dash_soft_top AS
SELECT e->>'name' AS label, COUNT(*) AS value
FROM public.skill_extraction_v3_results AS t
CROSS JOIN LATERAL jsonb_array_elements(
    CASE WHEN jsonb_typeof(t.soft_skills) = 'array' THEN t.soft_skills ELSE '[]'::jsonb END) AS e
WHERE e->>'name' IS NOT NULL AND e->>'name' <> ''
GROUP BY 1 ORDER BY value DESC LIMIT 15;

CREATE UNIQUE INDEX ON public.mv_dash_soft_top (label);

-- 图7: 大五人格维度分布（skills + overview 共用）
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_soft_dimension;
CREATE MATERIALIZED VIEW public.mv_dash_soft_dimension AS
SELECT
    CASE e->>'dimension'
        WHEN 'openness' THEN '开放性'
        WHEN 'conscientiousness' THEN '尽责性'
        WHEN 'extraversion' THEN '外向性'
        WHEN 'agreeableness' THEN '宜人性'
        WHEN 'neuroticism' THEN '神经质'
        ELSE '其他' END AS label,
    COUNT(*) AS value
FROM public.skill_extraction_v3_results AS t
CROSS JOIN LATERAL jsonb_array_elements(
    CASE WHEN jsonb_typeof(t.soft_skills) = 'array' THEN t.soft_skills ELSE '[]'::jsonb END) AS e
GROUP BY 1 ORDER BY value DESC;

CREATE UNIQUE INDEX ON public.mv_dash_soft_dimension (label);

-- 图8: 各职业大类下软技能维度对比
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_soft_by_major;
CREATE MATERIALIZED VIEW public.mv_dash_soft_by_major AS
SELECT
    CASE LEFT(m.occupation_code, 1)
        WHEN '1' THEN '党的机关、国家机关、群众团体和社会组织、企事业单位负责人'
        WHEN '2' THEN '专业技术人员'
        WHEN '3' THEN '办事人员和有关人员'
        WHEN '4' THEN '社会生产服务和生活服务人员'
        WHEN '5' THEN '农、林、牧、渔业生产及辅助人员'
        WHEN '6' THEN '生产制造及有关人员'
        WHEN '7' THEN '军人'
        WHEN '8' THEN '不便分类的其他从业人员'
        ELSE '未知' END AS major,
    CASE e->>'dimension'
        WHEN 'openness' THEN '开放性'
        WHEN 'conscientiousness' THEN '尽责性'
        WHEN 'extraversion' THEN '外向性'
        WHEN 'agreeableness' THEN '宜人性'
        WHEN 'neuroticism' THEN '神经质'
        ELSE '其他' END AS series,
    COUNT(*) AS value
FROM public.skill_extraction_v3_results AS t
JOIN public.occupation_detail_matches AS m ON m.recruitment_record_id = t.recruitment_record_id
CROSS JOIN LATERAL jsonb_array_elements(
    CASE WHEN jsonb_typeof(t.soft_skills) = 'array' THEN t.soft_skills ELSE '[]'::jsonb END) AS e
WHERE m.occupation_code IS NOT NULL AND m.occupation_code <> ''
GROUP BY 1, 2 ORDER BY 1, value DESC;

CREATE INDEX ON public.mv_dash_soft_by_major (major, series);

-- 图9: 单岗位软技能数量分布
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_soft_count;
CREATE MATERIALIZED VIEW public.mv_dash_soft_count AS
SELECT soft_skill_count AS bucket, COUNT(*) AS value
FROM public.skill_extraction_v3_results
WHERE soft_skill_count IS NOT NULL
GROUP BY 1 ORDER BY 1;

CREATE UNIQUE INDEX ON public.mv_dash_soft_count (bucket);
