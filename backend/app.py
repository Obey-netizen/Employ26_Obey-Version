"""FastAPI 应用装配：依赖注入、生命周期预热、路由注册。"""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from cache import TTLCache
from config import Settings, get_settings
from frozen_query_sources import FrozenQuerySourceStore
from export_jobs import ExportJobStore
from research_analysis_blocks import ResearchAnalysisBlockStore
from data_version import DataVersion, DataVersionStore
from routers import annotations
from routers import data_center
from routers import exports
from routers import detail
from routers import dictionary
from routers import jobs
from routers import major
from routers import occupations
from routers import overview
from routers import report
from routers import research
from routers import skills
from routers import trends
from service import OverviewService
from service_annotations import AnnotationsService
from service_jobs import JobsService
from service_major import MajorService
from service_occupations import OccupationsService
from service_skills import SkillsService
from service_detail import DetailService
from service_dictionary import DictionaryService
from service_report import ReportService
from service_research import ResearchQueryService
from service_trends import TrendsService

logger = logging.getLogger(__name__)


def create_app(settings: Settings | None = None) -> FastAPI:
    """构造并返回 FastAPI 应用。

    Args:
        settings: 后端配置，默认从环境变量读取。

    Returns:
        FastAPI: 装配完成的应用实例。
    """
    settings = settings or get_settings()
    data_versions = DataVersionStore(
        DataVersion(
            id=settings.published_data_version,
            updated_at=datetime.now(timezone.utc),
            status="published",
        )
    )
    cache = TTLCache(
        ttl_seconds=settings.cache_ttl_seconds,
        data_version_provider=lambda: data_versions.current().id,
        query_structure_version=settings.query_structure_version,
        max_entries=settings.query_cache_max_entries,
        max_bytes=settings.query_cache_max_bytes,
        interactive_limit=settings.interactive_concurrency_limit,
        export_limit=settings.export_concurrency_limit,
        prewarm_limit=settings.prewarm_concurrency_limit,
    )
    service = OverviewService(cache)
    jobs_service = JobsService(cache)
    occupations_service = OccupationsService(cache)
    skills_service = SkillsService(cache)
    annotations_service = AnnotationsService(cache)
    detail_service = DetailService(cache)
    dictionary_service = DictionaryService(cache)
    major_service = MajorService(cache)
    report_service = ReportService(cache)
    research_service = ResearchQueryService(cache)
    trends_service = TrendsService(cache)

    async def _prewarm_all() -> None:
        """后台串行预热各服务缓存。

        串行而非并发，避免对共享 PostgreSQL 同时压 5 条重聚合；
        单个服务预热失败不影响其余服务，首个请求会再尝试并暴露真实错误。
        """
        for svc, name in (
            (service, "总览"),
            (jobs_service, "招聘分析"),
            (occupations_service, "职业匹配"),
            (skills_service, "技能需求"),
            (annotations_service, "标注分析"),
            (detail_service, "数据明细"),
            (dictionary_service, "数据字典"),
            (major_service, "专业分析"),
        ):
            try:
                await asyncio.to_thread(cache.run_with_workload, "prewarm", svc.prewarm)
                logger.info("%s 预热完成", name)
            except Exception as exc:  # noqa: BLE001
                logger.warning("%s 预热失败: %s", name, exc, exc_info=True)

    async def _prewarm_published_version() -> None:
        version = data_versions.current()
        logger.info("开始预热已发布数据版本 %s", version.id)
        await _prewarm_all()

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        # 预热放到后台任务：端口立即开放对外服务，缓存在后台逐个预热，
        # 不再阻塞 uvicorn 开监听端口（冷启动重聚合曾使端口数分钟不可用）。
        prewarm_task = (
            asyncio.create_task(_prewarm_published_version())
            if settings.prewarm_on_startup
            else None
        )
        try:
            yield
        finally:
            # 关停：取消尚未完成的后台预热，避免悬挂任务告警
            if prewarm_task is not None and not prewarm_task.done():
                prewarm_task.cancel()

    app = FastAPI(
        title="Employ26 仪表盘 API", version="0.1.0", lifespan=lifespan
    )
    app.state.frozen_query_sources = FrozenQuerySourceStore(
        settings.local_test_space / "frozen-query-sources.json"
    )
    app.state.research_analysis_blocks = ResearchAnalysisBlockStore(
        settings.local_test_space / "research-analysis-blocks.json"
    )
    app.state.export_jobs = ExportJobStore()
    app.state.data_versions = data_versions
    app.state.query_cache = cache
    app.include_router(overview.router)
    app.dependency_overrides[overview.get_service] = lambda: service
    app.include_router(data_center.router)
    app.include_router(exports.router)
    app.include_router(jobs.router)
    app.dependency_overrides[jobs.get_service] = lambda: jobs_service
    app.include_router(occupations.router)
    app.dependency_overrides[occupations.get_service] = lambda: occupations_service
    app.include_router(skills.router)
    app.dependency_overrides[skills.get_service] = lambda: skills_service
    app.include_router(annotations.router)
    app.dependency_overrides[annotations.get_service] = lambda: annotations_service
    app.include_router(detail.router)
    app.dependency_overrides[detail.get_service] = lambda: detail_service
    app.include_router(dictionary.router)
    app.dependency_overrides[dictionary.get_service] = lambda: dictionary_service
    app.include_router(major.router)
    app.dependency_overrides[major.get_service] = lambda: major_service
    app.include_router(report.router)
    app.dependency_overrides[report.get_service] = lambda: report_service
    app.include_router(trends.router)
    app.dependency_overrides[trends.get_service] = lambda: trends_service
    app.include_router(research.router)
    app.dependency_overrides[research.get_service] = lambda: research_service

    @app.get("/api/health", tags=["health"])
    def health() -> dict[str, str]:
        """健康检查端点。"""
        return {"status": "ok"}

    return app


# uvicorn 入口引用对象：uvicorn src.dashboard_api.app:app
app = create_app()
