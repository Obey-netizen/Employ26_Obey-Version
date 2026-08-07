"""招聘数据分析页路由：/api/jobs/*。

镜像 routers/overview.py 的依赖注入写法——get_service 为占位，真正实例
由 create_app 通过 dependency_overrides 覆盖注入。所有筛选入参可选。
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query

from schemas.jobs import (
    FilterOptionsResponse,
    JobsDistributionsResponse,
    JobsTrendsResponse,
)
from service_jobs import JobsService

router = APIRouter(prefix="/api/jobs", tags=["jobs"])


def get_service() -> JobsService:
    """依赖占位：必须在 create_app 中用真实 JobsService 覆盖。"""
    raise RuntimeError("JobsService 未注入：应在 create_app 中覆盖此依赖")


def _filters(
    platform: str | None = Query(default=None),
    city: str | None = Query(default=None),
    start: str | None = Query(default=None),
    end: str | None = Query(default=None),
    education: str | None = Query(default=None),
    experience: str | None = Query(default=None),
    industry: str | None = Query(default=None),
) -> dict[str, str | None]:
    """把可选查询参数收敛为筛选字典。"""
    return {
        "platform": platform, "city": city, "start": start, "end": end,
        "education": education, "experience": experience, "industry": industry,
    }


@router.get("/distributions", response_model=JobsDistributionsResponse)
def distributions(
    filters: dict = Depends(_filters),
    service: JobsService = Depends(get_service),
) -> JobsDistributionsResponse:
    """带筛选的 6 组分布 + 筛选结果总数。"""
    return service.get_distributions(filters)


@router.get("/trends", response_model=JobsTrendsResponse)
def trends(
    filters: dict = Depends(_filters),
    service: JobsService = Depends(get_service),
) -> JobsTrendsResponse:
    """带筛选的按月招聘趋势。"""
    return service.get_trends(filters)


@router.get("/filter-options", response_model=FilterOptionsResponse)
def filter_options(
    service: JobsService = Depends(get_service),
) -> FilterOptionsResponse:
    """筛选下拉选项与日期边界。"""
    return service.get_filter_options()
