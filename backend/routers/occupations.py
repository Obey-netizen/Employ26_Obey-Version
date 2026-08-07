"""职业匹配分析页路由：单一组合端点 GET /api/occupations/distributions。

镜像 routers/overview.py 的占位依赖写法：get_service 默认抛错，
真正的服务实例在 create_app 中通过 dependency_overrides 注入。
"""

from __future__ import annotations

from fastapi import APIRouter, Depends

from schemas.occupations import OccupationsDistributionsResponse
from service_occupations import OccupationsService

router = APIRouter(prefix="/api/occupations", tags=["occupations"])


def get_service() -> OccupationsService:
    """占位依赖：必须由 create_app 用 dependency_overrides 覆盖。

    Raises:
        RuntimeError: 未在 create_app 注入真实服务时。
    """
    raise RuntimeError("OccupationsService 未注入：应在 create_app 中覆盖此依赖")


@router.get("/distributions", response_model=OccupationsDistributionsResponse)
def get_distributions(
    service: OccupationsService = Depends(get_service),
) -> OccupationsDistributionsResponse:
    """返回职业匹配分析 7 张图的组合数据（无入参，恒命中热缓存）。"""
    return service.get_distributions()
