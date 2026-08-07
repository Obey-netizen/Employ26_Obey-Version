"""标注分析页路由：单一组合端点 GET /api/annotations/distributions。

镜像 routers/skills.py 的占位依赖写法：get_service 默认抛错，
真正的服务实例在 create_app 中通过 dependency_overrides 注入。
"""

from __future__ import annotations

from fastapi import APIRouter, Depends

from schemas.annotations import AnnotationsDistributionsResponse
from service_annotations import AnnotationsService

router = APIRouter(prefix="/api/annotations", tags=["annotations"])


def get_service() -> AnnotationsService:
    """占位依赖：必须由 create_app 用 dependency_overrides 覆盖。

    Raises:
        RuntimeError: 未在 create_app 注入真实服务时。
    """
    raise RuntimeError("AnnotationsService 未注入：应在 create_app 中覆盖此依赖")


@router.get("/distributions", response_model=AnnotationsDistributionsResponse)
def get_distributions(
    service: AnnotationsService = Depends(get_service),
) -> AnnotationsDistributionsResponse:
    """返回标注分析 6 张图的组合数据（无入参，恒命中热缓存）。"""
    return service.get_distributions()
