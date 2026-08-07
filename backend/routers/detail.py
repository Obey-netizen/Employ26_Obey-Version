"""数据明细查询页路由：/api/detail/*。

镜像 routers/jobs.py：get_service 占位，由 create_app 经 dependency_overrides 注入真实实例。
records/export 共享筛选+搜索入参；单条按 rid 点查；export 走 CSV 流式响应。
"""

from __future__ import annotations

import csv
import io
from typing import Iterator

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse

from schemas.detail import DetailRecord, DetailRecordsResponse
from schemas.jobs import FilterOptionsResponse
from service_detail import DetailService

router = APIRouter(prefix="/api/detail", tags=["detail"])

# CSV 导出列（key, 中文表头），与表格 10 列一致。
_EXPORT_COLUMNS: list[tuple[str, str]] = [
    ("recruitment_record_id", "招聘记录ID"),
    ("source_platform", "平台"),
    ("work_city", "城市"),
    ("job_title", "岗位名称"),
    ("publish_date", "发布时间"),
    ("education_requirement_raw", "学历要求"),
    ("experience_requirement_raw", "经验要求"),
    ("occupation_title", "职业识别结果"),
    ("hard_skill_count", "硬技能数量"),
    ("soft_skill_count", "软技能数量"),
]


def get_service() -> DetailService:
    """依赖占位：必须在 create_app 中用真实 DetailService 覆盖。"""
    raise RuntimeError("DetailService 未注入：应在 create_app 中覆盖此依赖")


def _filters(
    platform: str | None = Query(default=None),
    city: str | None = Query(default=None),
    education: str | None = Query(default=None),
    experience: str | None = Query(default=None),
    industry: str | None = Query(default=None),
    start: str | None = Query(default=None),
    end: str | None = Query(default=None),
) -> dict[str, str | None]:
    """把 7 个可选筛选参数收敛为字典（与 jobs_sql.build_where 同名）。"""
    return {
        "platform": platform, "city": city, "start": start, "end": end,
        "education": education, "experience": experience, "industry": industry,
    }


@router.get("/records", response_model=DetailRecordsResponse)
def records(
    filters: dict = Depends(_filters),
    keyword: str | None = Query(default=None),
    sort: str | None = Query(default=None),
    order: str | None = Query(default=None),
    page: int = Query(default=1),
    page_size: int = Query(default=50),
    service: DetailService = Depends(get_service),
) -> DetailRecordsResponse:
    """明细分页查询（筛选/搜索/排序/跳页）。"""
    return service.get_records(filters, keyword, sort, order, page, page_size)


@router.get("/record/{rid}", response_model=DetailRecord)
def record(
    rid: str,
    service: DetailService = Depends(get_service),
) -> DetailRecord:
    """单条记录全详情；rid 查无返回 404。"""
    data = service.get_record(rid)
    if data is None:
        raise HTTPException(status_code=404, detail="记录不存在")
    return data


def _render_value(key: str, value: object) -> str:
    """CSV 单元格渲染：职业未匹配 → '未匹配'；空技能数 → '—'；其余 None → 空串。"""
    if key == "occupation_title":
        return str(value) if value else "未匹配"
    if key in ("hard_skill_count", "soft_skill_count"):
        return "—" if value is None else str(value)
    return "" if value is None else str(value)


def _csv_stream(rows: list[dict]) -> Iterator[str]:
    """生成带 UTF-8 BOM 与中文表头的 CSV 文本流（Excel 友好）。"""
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    buffer.write("﻿")  # BOM，保证 Excel 正确识别 UTF-8 中文
    writer.writerow([title for _, title in _EXPORT_COLUMNS])
    yield buffer.getvalue()
    buffer.seek(0)
    buffer.truncate(0)
    for row in rows:
        writer.writerow([_render_value(key, row.get(key)) for key, _ in _EXPORT_COLUMNS])
        yield buffer.getvalue()
        buffer.seek(0)
        buffer.truncate(0)


@router.get("/export")
def export(
    filters: dict = Depends(_filters),
    keyword: str | None = Query(default=None),
    sort: str | None = Query(default=None),
    order: str | None = Query(default=None),
    service: DetailService = Depends(get_service),
) -> StreamingResponse:
    """导出当前筛选全集为 CSV（封顶 5 万行，流式，不缓存）。"""
    rows = service.get_export_rows(filters, keyword, sort, order)
    return StreamingResponse(
        _csv_stream(rows),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=detail_export.csv"},
    )


@router.get("/filter-options", response_model=FilterOptionsResponse)
def filter_options(
    service: DetailService = Depends(get_service),
) -> FilterOptionsResponse:
    """筛选下拉选项与日期边界（复用招聘页口径）。"""
    return service.get_filter_options()
