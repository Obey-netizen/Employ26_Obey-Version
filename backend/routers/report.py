"""报告导出路由：各页面 Markdown / PDF 报告下载端点。"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from io import BytesIO

from service_report import ReportService

router = APIRouter(prefix="/api/report", tags=["report"])


def get_service() -> ReportService:
    raise RuntimeError("ReportService 未注入：应在 create_app 中覆盖此依赖")


def _response(md_content: str, filename: str, fmt: str = "md") -> StreamingResponse:
    if fmt == "pdf":
        # PDF is not in the verified export capability set yet.  Returning a
        # deterministic response protects the API from optional runtime
        # dependencies and prevents advertising an unverified artifact.
        raise HTTPException(status_code=503, detail="PDF 导出尚未完成正式工程核验")
    if fmt != "md":
        raise HTTPException(status_code=422, detail="fmt 仅支持 md")
    buf = BytesIO(md_content.encode("utf-8"))
    return StreamingResponse(buf, media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}.md"'})


@router.get("/overview")
def report_overview(fmt: str = Query(default="md"), service: ReportService = Depends(get_service)):
    return _response(service.overview(), "overview-report", fmt)


@router.get("/jobs")
def report_jobs(
    fmt: str = Query(default="md"),
    platform: str = Query(default=""), city: str = Query(default=""),
    start: str = Query(default=""), end: str = Query(default=""),
    education: str = Query(default=""), experience: str = Query(default=""),
    industry: str = Query(default=""),
    service: ReportService = Depends(get_service),
):
    report = service.jobs(platform, city, start, end, education, experience, industry)
    return _response(report, "jobs-report", fmt)


@router.get("/occupations")
def report_occupations(fmt: str = Query(default="md"), service: ReportService = Depends(get_service)):
    return _response(service.occupations(), "occupations-report", fmt)


@router.get("/skills")
def report_skills(fmt: str = Query(default="md"), service: ReportService = Depends(get_service)):
    return _response(service.skills(), "skills-report", fmt)


@router.get("/major")
def report_major(fmt: str = Query(default="md"), service: ReportService = Depends(get_service)):
    return _response(service.major(), "major-report", fmt)


@router.get("/annotations")
def report_annotations(fmt: str = Query(default="md"), service: ReportService = Depends(get_service)):
    return _response(service.annotations(), "annotations-report", fmt)


@router.get("/trends")
def report_trends(
    fmt: str = Query(default="md"),
    granularity: str = Query(default="year", pattern="^(year|quarter|month)$"),
    growth_mode: str = Query(default="year", pattern="^(year|half)$"),
    service: ReportService = Depends(get_service),
):
    report = service.trends(granularity, growth_mode)
    return _response(report, "trends-report", fmt)
