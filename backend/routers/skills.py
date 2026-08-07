"""技能需求分析页路由：单一组合端点 GET /api/skills/distributions。

镜像 routers/occupations.py 的占位依赖写法：get_service 默认抛错，
真正的服务实例在 create_app 中通过 dependency_overrides 注入。
"""

from __future__ import annotations

from fastapi import APIRouter, Depends

from schemas.skills import SkillsDistributionsResponse
from service_skills import SkillsService

router = APIRouter(prefix="/api/skills", tags=["skills"])


def get_service() -> SkillsService:
    """占位依赖：必须由 create_app 用 dependency_overrides 覆盖。

    Raises:
        RuntimeError: 未在 create_app 注入真实服务时。
    """
    raise RuntimeError("SkillsService 未注入：应在 create_app 中覆盖此依赖")


@router.get("/distributions", response_model=SkillsDistributionsResponse)
def get_distributions(
    service: SkillsService = Depends(get_service),
) -> SkillsDistributionsResponse:
    """返回技能需求分析 9 张图的组合数据（无入参，恒命中热缓存）。"""
    return service.get_distributions()
