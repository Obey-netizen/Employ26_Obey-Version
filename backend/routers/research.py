"""确定性研究注册表、查询与证据样本路由。"""

from __future__ import annotations

import secrets
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from research_registry import UnsupportedResearchQuery
from schemas.research import (
    ResearchQueryRequest,
    ResearchQueryResponse,
    ResearchSampleRequest,
    ResearchSampleResponse,
)
from service_research import ResearchQueryService

router = APIRouter(prefix="/api/research", tags=["research"])


def _public_error(code: str, message: str) -> dict[str, str | bool]:
    return {
        "code": code,
        "message": message,
        "correlation_id": "cor-" + secrets.token_hex(8),
        "retryable": False,
    }


def get_service() -> ResearchQueryService:
    raise RuntimeError("ResearchQueryService 未注入：应在 create_app 中覆盖此依赖")


@router.get("/registry")
def registry(service: ResearchQueryService = Depends(get_service)) -> dict[str, Any]:
    """返回指标、变量、真实视图组合和广东 21 城标准注册表。"""

    return service.get_registry()


@router.post("/query", response_model=ResearchQueryResponse)
def query(
    request: ResearchQueryRequest,
    service: ResearchQueryService = Depends(get_service),
) -> ResearchQueryResponse:
    """执行白名单内的确定性物化视图查询。"""

    try:
        return service.execute(request)
    except UnsupportedResearchQuery as exc:
        raise HTTPException(
            status_code=422,
            detail=_public_error("unsupported_research_query", str(exc)),
        ) from exc


@router.post("/samples", response_model=ResearchSampleResponse)
def samples(
    request: ResearchSampleRequest,
    service: ResearchQueryService = Depends(get_service),
) -> ResearchSampleResponse:
    """按已执行证据点回到有限招聘信息样本。"""

    try:
        return service.get_samples(request)
    except UnsupportedResearchQuery as exc:
        raise HTTPException(
            status_code=422,
            detail=_public_error("unsupported_research_query", str(exc)),
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=_public_error("sample_trace_unavailable", str(exc)),
        ) from exc
