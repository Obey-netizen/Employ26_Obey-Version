"""专业需求分析页路由：metrics + distributions 两个只读端点。"""

from __future__ import annotations

from fastapi import APIRouter, Depends

from schemas.major import MajorDistributionsResponse, MajorMetricsResponse
from service_major import MajorService

router = APIRouter(prefix="/api/major", tags=["major"])


def get_service() -> MajorService:
    """占位依赖：必须由 create_app 用 dependency_overrides 覆盖。

    Raises:
        RuntimeError: 未在 create_app 注入真实服务时。
    """
    raise RuntimeError("MajorService 未注入：应在 create_app 中覆盖此依赖")


@router.get("/metrics", response_model=MajorMetricsResponse)
def read_metrics(
    service: MajorService = Depends(get_service),
) -> MajorMetricsResponse:
    """返回 4 个 KPI 指标。"""
    return service.get_metrics()


@router.get("/distributions", response_model=MajorDistributionsResponse)
def read_distributions(
    service: MajorService = Depends(get_service),
) -> MajorDistributionsResponse:
    """返回 6 组专业分布图表数据。"""
    return service.get_distributions()
