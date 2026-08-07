"""总览页路由：metrics / trends / distributions 三个只读端点。"""

from __future__ import annotations

from fastapi import APIRouter, Depends

from schemas.overview import (
    DistributionsResponse,
    MetricsResponse,
    TrendsResponse,
)
from service import OverviewService

router = APIRouter(prefix="/api/overview", tags=["overview"])


def get_service() -> OverviewService:
    """OverviewService 依赖占位。

    真实实例在 create_app 中通过 dependency_overrides 注入单例；
    未注入时直接调用应报错，避免静默连库。

    Returns:
        OverviewService: 业务服务实例（由覆盖提供）。
    """
    raise RuntimeError("OverviewService 未注入：应在 create_app 中覆盖此依赖")


@router.get("/metrics", response_model=MetricsResponse)
def read_metrics(
    service: OverviewService = Depends(get_service),
) -> MetricsResponse:
    """返回 8 个 KPI 指标。"""
    return service.get_metrics()


@router.get("/trends", response_model=TrendsResponse)
def read_trends(
    service: OverviewService = Depends(get_service),
) -> TrendsResponse:
    """返回招聘趋势（按月）。"""
    return service.get_trends()


@router.get("/distributions", response_model=DistributionsResponse)
def read_distributions(
    service: OverviewService = Depends(get_service),
) -> DistributionsResponse:
    """返回 5 组分布。"""
    return service.get_distributions()
