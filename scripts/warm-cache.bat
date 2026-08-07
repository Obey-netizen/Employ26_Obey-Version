@echo off
REM 预热仪表盘后端缓存：依次请求所有页面 API，让 TTLCache 提前热好
REM 每天凌晨跑一次，用户白天访问时全部命中热缓存
echo [%date% %time%] Starting cache warm-up...

REM 总览页
curl -s -o nul http://127.0.0.1:8000/api/overview/metrics
curl -s -o nul http://127.0.0.1:8000/api/overview/trends
curl -s -o nul http://127.0.0.1:8000/api/overview/distributions

REM 招聘分析
curl -s -o nul http://127.0.0.1:8000/api/jobs/filter-options
curl -s -o nul http://127.0.0.1:8000/api/jobs/distributions
curl -s -o nul http://127.0.0.1:8000/api/jobs/trends

REM 职业匹配
curl -s -o nul http://127.0.0.1:8000/api/occupations/distributions

REM 技能需求
curl -s -o nul http://127.0.0.1:8000/api/skills/distributions

REM 标注分析
curl -s -o nul http://127.0.0.1:8000/api/annotations/distributions

REM 数据明细
curl -s -o nul "http://127.0.0.1:8000/api/detail/filter-options"
curl -s -o nul "http://127.0.0.1:8000/api/detail/records?sort=publish_date&order=desc&page=1&page_size=50"

REM 数据字典
curl -s -o nul http://127.0.0.1:8000/api/dictionary

echo [%date% %time%] Cache warm-up complete.
