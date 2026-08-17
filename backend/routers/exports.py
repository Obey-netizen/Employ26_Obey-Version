"""Export-job lifecycle endpoints for already frozen research analysis blocks."""

from __future__ import annotations

import json
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict

from export_csv import render_csv
from export_markdown import render_markdown
from export_jobs import ExportArtifact, ExportJob, ExportJobStore, ExportUnavailable
from export_documents import render_pdf
from research_analysis_blocks import ResearchAnalysisBlock, ResearchAnalysisBlockStore


router = APIRouter(prefix="/api/exports", tags=["exports"])
_fallback_jobs = ExportJobStore()


class CreateExportJob(BaseModel):
    model_config = ConfigDict(extra="forbid")
    research_id: str
    block_id: str
    format: Literal["markdown", "csv", "pdf"]


def get_job_store(request: Request) -> ExportJobStore:
    return getattr(request.app.state, "export_jobs", _fallback_jobs)


def get_block_store(request: Request) -> ResearchAnalysisBlockStore:
    return getattr(request.app.state, "research_analysis_blocks", ResearchAnalysisBlockStore())


def _public_job(job: ExportJob) -> dict[str, object]:
    return {
        "id": job.id,
        "format": job.format,
        "stage": job.stage,
        "created_at": job.created_at.isoformat(),
        "expires_at": job.expires_at.isoformat(),
        "parent_job_id": job.parent_job_id,
    }


_CSV_PROVENANCE_COLUMNS = (
    "research_id",
    "block_id",
    "frozen_at",
    "query_period",
    "query_filters",
    "data_updated_at",
)


def _canonical_json(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def _csv_artifact(block: ResearchAnalysisBlock, research_id: str) -> ExportArtifact:
    """Render one rectangular table with frozen provenance on every data row."""

    table_reference = block.table_reference
    query_reference = block.query_reference
    title = block.title
    rows = table_reference.get("rows", []) if isinstance(table_reference, dict) else []
    if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
        raise HTTPException(status_code=409, detail="冻结分析块的表格数据无效")
    data_columns = [
        column
        for column in dict.fromkeys(column for row in rows for column in row if isinstance(column, str))
        if column not in _CSV_PROVENANCE_COLUMNS
    ]
    provenance = {
        "research_id": research_id,
        "block_id": block.id,
        "frozen_at": block.created_at,
        "query_period": _canonical_json(query_reference.get("period")),
        "query_filters": _canonical_json(query_reference.get("filters", [])),
        "data_updated_at": query_reference.get("dataUpdatedAt") or "",
    }
    export_rows = [{**row, **provenance} for row in (rows or [{}])]
    filters = query_reference.get("filters", []) if isinstance(query_reference, dict) else []
    applied_filters = {
        str(item.get("field")): list(item.get("values", []))
        for item in filters
        if isinstance(item, dict) and isinstance(item.get("values"), list)
    }
    artifact = render_csv(
        title=title,
        columns=[*_CSV_PROVENANCE_COLUMNS, *data_columns],
        rows=export_rows,
        applied_filters=applied_filters,
    )
    return ExportArtifact(
        content=artifact.content,
        media_type="text/csv; charset=utf-8",
        filename="research-analysis.csv",
    )


def _markdown_artifact(block: ResearchAnalysisBlock, research_id: str) -> ExportArtifact:
    """Render Markdown only from the exact server-owned frozen block."""

    try:
        generated = render_markdown(research_id=research_id, blocks=[block])
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return ExportArtifact(
        content=generated.content,
        media_type="text/markdown; charset=utf-8",
        filename="research-analysis.md",
    )


def _pdf_artifact(block: ResearchAnalysisBlock, research_id: str) -> ExportArtifact:
    """Render PDF only from the exact server-owned frozen block."""

    try:
        generated = render_pdf(research_id=research_id, blocks=[block])
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return ExportArtifact(
        content=generated.content,
        media_type="application/pdf",
        filename="research-analysis.pdf",
    )


@router.post("/jobs", status_code=201)
def create_job(
    request: CreateExportJob,
    job_store: ExportJobStore = Depends(get_job_store),
    block_store: ResearchAnalysisBlockStore = Depends(get_block_store),
) -> dict[str, object]:
    """Queue only a real FastAPI-owned frozen block; no browser rows are accepted."""

    block = next((item for item in block_store.list(request.research_id) if item.id == request.block_id), None)
    if block is None:
        raise HTTPException(status_code=404, detail="研究或分析块不存在")
    job = job_store.create(
        research_id=request.research_id,
        block_id=request.block_id,
        format=request.format,
    )
    # Generation is synchronous only for the small frozen-block test path.
    # The lifecycle boundary remains explicit so a worker can replace this
    # call for large tasks without accepting browser-provided data.
    if request.format == "markdown":
        artifact = _markdown_artifact(block, request.research_id)
    elif request.format == "csv":
        artifact = _csv_artifact(block, request.research_id)
    else:
        artifact = _pdf_artifact(block, request.research_id)
    return _public_job(job_store.store_artifact(job.id, artifact))


@router.get("/jobs/{job_id}")
def get_job(job_id: str, job_store: ExportJobStore = Depends(get_job_store)) -> dict[str, object]:
    try:
        return _public_job(job_store.get(job_id))
    except ExportUnavailable as exc:
        raise HTTPException(status_code=404, detail="导出任务不存在") from exc


@router.post("/jobs/{job_id}/cancel")
def cancel_job(job_id: str, job_store: ExportJobStore = Depends(get_job_store)) -> dict[str, object]:
    try:
        return _public_job(job_store.cancel(job_id))
    except ExportUnavailable as exc:
        raise HTTPException(status_code=404, detail="导出任务不存在") from exc


@router.post("/jobs/{job_id}/retry", status_code=201)
def retry_job(job_id: str, job_store: ExportJobStore = Depends(get_job_store)) -> dict[str, object]:
    try:
        return _public_job(job_store.retry(job_id))
    except ExportUnavailable as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.post("/jobs/{job_id}/download-authorization", status_code=201)
def authorize_download(job_id: str, job_store: ExportJobStore = Depends(get_job_store)) -> dict[str, str]:
    """Issue a short-lived opaque URL only after the exact job is complete."""

    try:
        authorization = job_store.download(job_id)
    except ExportUnavailable as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return {"download_url": f"/api/exports/downloads/{authorization.token}"}


@router.get("/downloads/{token}")
def download_artifact(token: str, job_store: ExportJobStore = Depends(get_job_store)) -> Response:
    try:
        artifact = job_store.resolve_download(token)
    except ExportUnavailable as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return Response(
        content=artifact.content,
        media_type=artifact.media_type,
        headers={"Content-Disposition": f'attachment; filename="{artifact.filename}"'},
    )
