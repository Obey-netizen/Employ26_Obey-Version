-- 刷新技能分析页物化视图（每天/每次全量技能抽取落库后执行）
REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_dash_hard_top;
REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_dash_hard_category;
REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_dash_hard_by_major;
REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_dash_hard_by_city;
REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_dash_hard_count;
REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_dash_soft_top;
REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_dash_soft_dimension;
REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_dash_soft_by_major;
REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_dash_soft_count;
