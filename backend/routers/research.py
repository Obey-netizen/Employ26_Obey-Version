"""确定性研究注册表、查询与证据样本路由。"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse, Response

from export_csv import render_csv
from frozen_query_sources import FrozenQuerySourceStore
from research_analysis_blocks import (
    CreateResearchAnalysisBlock,
    ResearchAnalysisBlock,
    ResearchAnalysisBlockStore,
    UpdateResearchAnalysisBlock,
)
from research_registry import UnsupportedResearchQuery
from schemas.research import (
    build_public_research_error,
    ResearchQueryRequest,
    ResearchQueryResponse,
    ResearchSampleRequest,
    ResearchSampleResponse,
)
from service_research import ResearchQueryService

router = APIRouter(prefix="/api/research", tags=["research"])
_fallback_analysis_block_store = ResearchAnalysisBlockStore()


def get_service() -> ResearchQueryService:
    raise RuntimeError("ResearchQueryService 未注入：应在 create_app 中覆盖此依赖")


def get_source_store(request: Request) -> FrozenQuerySourceStore:
    return getattr(request.app.state, "frozen_query_sources", FrozenQuerySourceStore())


def get_analysis_block_store(request: Request) -> ResearchAnalysisBlockStore:
    return getattr(request.app.state, "research_analysis_blocks", _fallback_analysis_block_store)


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
            detail=build_public_research_error("unsupported_research_query"),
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
            detail=build_public_research_error("unsupported_research_query"),
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=build_public_research_error("sample_trace_unavailable"),
        ) from exc


@router.post("/{research_id}/blocks", response_model=ResearchAnalysisBlock, status_code=201)
def create_analysis_block(
    research_id: str,
    request: CreateResearchAnalysisBlock,
    source_store: FrozenQuerySourceStore = Depends(get_source_store),
    block_store: ResearchAnalysisBlockStore = Depends(get_analysis_block_store),
) -> ResearchAnalysisBlock:
    """Create a research block exclusively from a server-frozen successful query."""

    source = source_store.get(request.source_id)
    if source is None:
        raise HTTPException(status_code=404, detail="冻结查询来源不存在或已过期")
    return block_store.create(
        research_id,
        source,
        title=request.title,
        user_note=request.user_note,
    )


@router.get("/{research_id}/blocks", response_model=dict[str, list[ResearchAnalysisBlock]])
def list_analysis_blocks(
    research_id: str,
    block_store: ResearchAnalysisBlockStore = Depends(get_analysis_block_store),
) -> dict[str, list[ResearchAnalysisBlock]]:
    """Read the FastAPI-owned frozen analysis blocks for the selected research."""

    return {"items": block_store.list(research_id)}


@router.patch("/{research_id}/blocks/{block_id}", response_model=ResearchAnalysisBlock)
def revise_analysis_block(
    research_id: str,
    block_id: str,
    request: UpdateResearchAnalysisBlock,
    block_store: ResearchAnalysisBlockStore = Depends(get_analysis_block_store),
) -> ResearchAnalysisBlock:
    """Protect server-owned analysis blocks from concurrent stale overwrites."""

    code, block = block_store.revise(research_id, block_id, request)
    if code == "not_found":
        raise HTTPException(status_code=404, detail="研究或分析块不存在")
    if code == "revision_conflict":
        return JSONResponse(
            status_code=409,
            content={"code": code, "current": block.model_dump(by_alias=True)},
        )  # type: ignore[return-value]
    assert block is not None
    return block


@router.delete("/{research_id}/blocks/{block_id}")
def remove_analysis_block(
    research_id: str,
    block_id: str,
    block_store: ResearchAnalysisBlockStore = Depends(get_analysis_block_store),
) -> dict[str, list[ResearchAnalysisBlock]]:
    """Remove exactly one FastAPI-owned analysis block."""

    remaining = block_store.remove(research_id, block_id)
    if remaining is None:
        raise HTTPException(status_code=404, detail="研究或分析块不存在")
    return {"items": remaining}


@router.get("/{research_id}/blocks/{block_id}/export.csv")
def export_analysis_block_csv(
    research_id: str,
    block_id: str,
    block_store: ResearchAnalysisBlockStore = Depends(get_analysis_block_store),
) -> Response:
    """Render a downloadable CSV strictly from a server-owned frozen analysis block."""

    block = next((item for item in block_store.list(research_id) if item.id == block_id), None)
    if block is None:
        raise HTTPException(status_code=404, detail="研究或分析块不存在")
    rows = block.table_reference.get("rows", [])
    if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
        raise HTTPException(status_code=409, detail="冻结分析块的表格数据无效")
    columns = list(dict.fromkeys(column for row in rows for column in row if isinstance(column, str)))
    filters = block.query_reference.get("filters", [])
    applied_filters = {
        str(item.get("field")): list(item.get("values", []))
        for item in filters
        if isinstance(item, dict) and isinstance(item.get("values"), list)
    }
    artifact = render_csv(
        title=block.title,
        columns=columns,
        rows=rows,
        applied_filters=applied_filters,
    )
    return Response(
        content=artifact.content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="analysis-block-{block.id}.csv"'},
    )
