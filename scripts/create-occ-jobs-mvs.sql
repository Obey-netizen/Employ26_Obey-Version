-- =============================================================
-- 职业匹配分析页 + 招聘分析筛选器 物化视图
-- =============================================================

-- ===== 图1：职业大类分布 =====
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_occ_major;
CREATE MATERIALIZED VIEW public.mv_dash_occ_major AS
SELECT CASE LEFT(occupation_code, 1)
    WHEN '1' THEN '党的机关、国家机关、群众团体和社会组织、企事业单位负责人'
    WHEN '2' THEN '专业技术人员'
    WHEN '3' THEN '办事人员和有关人员'
    WHEN '4' THEN '社会生产服务和生活服务人员'
    WHEN '5' THEN '农、林、牧、渔业生产及辅助人员'
    WHEN '6' THEN '生产制造及有关人员'
    WHEN '7' THEN '军人'
    WHEN '8' THEN '不便分类的其他从业人员'
    ELSE '未知' END AS label, COUNT(*) AS value
FROM public.occupation_detail_matches
WHERE is_matched IS TRUE AND occupation_code IS NOT NULL AND occupation_code <> ''
GROUP BY 1 ORDER BY value DESC;
CREATE UNIQUE INDEX ON public.mv_dash_occ_major (label);

-- ===== 图2：职业中类 Top15 =====
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_occ_medium;
CREATE MATERIALIZED VIEW public.mv_dash_occ_medium AS
SELECT COALESCE(NULLIF(b2."中类", ''), '未知') AS label, COUNT(*) AS value
FROM public.occupation_detail_matches AS m
LEFT JOIN public.occ_dict_unified AS b2
    ON b2.node_type = 'class_backbone' AND b2."级别" = '2'
    AND b2."职业代码" = LEFT(REPLACE(m.occupation_code, '-', ''), 3)
WHERE m.is_matched IS TRUE AND m.occupation_code IS NOT NULL AND m.occupation_code <> ''
GROUP BY 1 ORDER BY value DESC LIMIT 15;
CREATE UNIQUE INDEX ON public.mv_dash_occ_medium (label);

-- ===== 图3：职业小类 Top15 =====
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_occ_minor;
CREATE MATERIALIZED VIEW public.mv_dash_occ_minor AS
SELECT b3."小类" AS label, COUNT(*) AS value
FROM public.occupation_detail_matches AS m
LEFT JOIN public.occ_dict_unified AS b3
    ON b3.node_type = 'class_backbone' AND b3."级别" = '3'
    AND b3."职业代码" = LEFT(REPLACE(m.occupation_code, '-', ''), 5)
WHERE m.is_matched IS TRUE AND m.occupation_code IS NOT NULL AND m.occupation_code <> ''
    AND b3."小类" IS NOT NULL AND b3."小类" <> ''
GROUP BY 1 ORDER BY value DESC LIMIT 15;
CREATE UNIQUE INDEX ON public.mv_dash_occ_minor (label);

-- ===== 图4：职业细类 Top15 =====
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_occ_detail;
CREATE MATERIALIZED VIEW public.mv_dash_occ_detail AS
SELECT COALESCE(NULLIF(occupation_title, ''), '未知') AS label, COUNT(*) AS value
FROM public.occupation_detail_matches
WHERE is_matched IS TRUE AND occupation_code IS NOT NULL AND occupation_code <> ''
GROUP BY 1 ORDER BY value DESC LIMIT 15;
CREATE UNIQUE INDEX ON public.mv_dash_occ_detail (label);

-- ===== 图5：匹配置信度分布 =====
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_occ_match_rate;
CREATE MATERIALIZED VIEW public.mv_dash_occ_match_rate AS
SELECT CASE
    WHEN m.top1_score >= 0.7 THEN '高置信度'
    WHEN m.top1_score >= 0.5 THEN '中置信度'
    ELSE '低置信度' END AS label, COUNT(*) AS value
FROM public.recruitment_jobs_normalized AS r
LEFT JOIN public.occupation_detail_matches AS m ON m.recruitment_record_id = r.recruitment_record_id
GROUP BY 1 ORDER BY value DESC;
CREATE UNIQUE INDEX ON public.mv_dash_occ_match_rate (label);

-- ===== 图6：Top1 匹配分数分布 =====
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_occ_score_hist;
CREATE MATERIALIZED VIEW public.mv_dash_occ_score_hist AS
SELECT width_bucket(top1_score, 0, 1, 20) AS bucket, COUNT(*) AS value
FROM public.occupation_detail_matches
WHERE top1_score IS NOT NULL
GROUP BY 1 ORDER BY 1;
CREATE UNIQUE INDEX ON public.mv_dash_occ_score_hist (bucket);

-- ===== 图7：平台×大类结构对比 =====
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_occ_platform;
CREATE MATERIALIZED VIEW public.mv_dash_occ_platform AS
SELECT source_platform AS platform,
    CASE LEFT(occupation_code, 1)
    WHEN '1' THEN '党的机关、国家机关、群众团体和社会组织、企事业单位负责人'
    WHEN '2' THEN '专业技术人员'
    WHEN '3' THEN '办事人员和有关人员'
    WHEN '4' THEN '社会生产服务和生活服务人员'
    WHEN '5' THEN '农、林、牧、渔业生产及辅助人员'
    WHEN '6' THEN '生产制造及有关人员'
    WHEN '7' THEN '军人'
    WHEN '8' THEN '不便分类的其他从业人员'
    ELSE '未知' END AS major,
    COUNT(*) AS value
FROM public.occupation_detail_matches
WHERE is_matched IS TRUE AND occupation_code IS NOT NULL AND occupation_code <> ''
GROUP BY 1, 2 ORDER BY 1, value DESC;
CREATE INDEX ON public.mv_dash_occ_platform (platform, major);

-- ===== 招聘分析：筛选器下拉选项 =====
-- 平台列表
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_jobs_platforms;
CREATE MATERIALIZED VIEW public.mv_dash_jobs_platforms AS
SELECT DISTINCT source_platform AS v FROM public.recruitment_jobs_normalized ORDER BY 1;
CREATE UNIQUE INDEX ON public.mv_dash_jobs_platforms (v);

-- 城市 Top 50
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_jobs_cities;
CREATE MATERIALIZED VIEW public.mv_dash_jobs_cities AS
SELECT work_city AS v FROM public.recruitment_jobs_normalized
WHERE work_city IS NOT NULL AND work_city <> ''
GROUP BY 1 ORDER BY COUNT(*) DESC LIMIT 50;
CREATE UNIQUE INDEX ON public.mv_dash_jobs_cities (v);

-- 行业 Top 50
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_jobs_industries;
CREATE MATERIALIZED VIEW public.mv_dash_jobs_industries AS
SELECT company_industry_raw AS v FROM public.recruitment_jobs_normalized
WHERE company_industry_raw IS NOT NULL AND company_industry_raw <> ''
GROUP BY 1 ORDER BY COUNT(*) DESC LIMIT 50;
CREATE UNIQUE INDEX ON public.mv_dash_jobs_industries (v);

-- 学历/经验/规模桶（与 jobs_sql CASE 口径一致）
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_jobs_educations;
CREATE MATERIALIZED VIEW public.mv_dash_jobs_educations AS
SELECT DISTINCT CASE
    WHEN education_requirement_raw IS NULL OR btrim(education_requirement_raw) = '' THEN '不限'
    WHEN education_requirement_raw LIKE '%不限%' THEN '不限'
    WHEN education_requirement_raw LIKE '%博士%' THEN '博士'
    WHEN education_requirement_raw LIKE '%硕士%' OR education_requirement_raw LIKE '%研究生%' THEN '硕士'
    WHEN education_requirement_raw LIKE '%本科%' THEN '本科'
    WHEN education_requirement_raw LIKE '%大专%' THEN '大专'
    WHEN education_requirement_raw LIKE '%高中%' OR education_requirement_raw LIKE '%中专%'
        OR education_requirement_raw LIKE '%中技%' OR education_requirement_raw LIKE '%中职%' THEN '高中/中专/中技'
    ELSE '其他' END AS v
FROM public.recruitment_jobs_normalized
ORDER BY 1;
CREATE UNIQUE INDEX ON public.mv_dash_jobs_educations (v);

DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_jobs_experiences;
CREATE MATERIALIZED VIEW public.mv_dash_jobs_experiences AS
SELECT DISTINCT CASE
    WHEN experience_requirement_raw IS NULL OR btrim(experience_requirement_raw) = '' THEN '不限'
    WHEN experience_requirement_raw LIKE '%经验不限%' OR experience_requirement_raw LIKE '%无经验%' THEN '不限'
    WHEN experience_requirement_raw LIKE '%在校生%' OR experience_requirement_raw LIKE '%应届生%' THEN '在校生/应届生'
    WHEN experience_requirement_raw LIKE '%10年%' THEN '10年以上'
    WHEN experience_requirement_raw LIKE '%5-10年%' OR experience_requirement_raw LIKE '%5-10 %' THEN '5-10年'
    WHEN experience_requirement_raw LIKE '%3-5年%' OR experience_requirement_raw LIKE '%3-5 %' THEN '3-5年'
    WHEN experience_requirement_raw LIKE '%1-3年%' OR experience_requirement_raw LIKE '%1-3 %' THEN '1-3年'
    WHEN experience_requirement_raw LIKE '%1年%' THEN '1年'
    ELSE '其他' END AS v
FROM public.recruitment_jobs_normalized
ORDER BY 1;
CREATE UNIQUE INDEX ON public.mv_dash_jobs_experiences (v);

DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_jobs_sizes;
CREATE MATERIALIZED VIEW public.mv_dash_jobs_sizes AS
SELECT DISTINCT CASE
    WHEN company_size_raw IS NULL OR btrim(company_size_raw) = '' THEN '不限'
    WHEN company_size_raw LIKE '%少于50人%' OR company_size_raw LIKE '%50人以下%' THEN '少于50人'
    WHEN company_size_raw LIKE '%50-99人%' THEN '50-99人'
    WHEN company_size_raw LIKE '%100-499人%' OR company_size_raw LIKE '%150-500人%' THEN '100-499人'
    WHEN company_size_raw LIKE '%500-999人%' THEN '500-999人'
    WHEN company_size_raw LIKE '%1000-9999人%' OR company_size_raw LIKE '%5000-10000人%' OR company_size_raw LIKE '%1000人以上%' THEN '1000-9999人'
    WHEN company_size_raw LIKE '%10000人以上%' THEN '10000人以上'
    ELSE '其他' END AS v
FROM public.recruitment_jobs_normalized
ORDER BY 1;
CREATE UNIQUE INDEX ON public.mv_dash_jobs_sizes (v);

-- 日期范围
DROP MATERIALIZED VIEW IF EXISTS public.mv_dash_jobs_dates;
CREATE MATERIALIZED VIEW public.mv_dash_jobs_dates AS
SELECT MIN(publish_date) AS date_min, MAX(publish_date) AS date_max
FROM public.recruitment_jobs_normalized
WHERE publish_date IS NOT NULL AND publish_date <> '';
