"""数据字典路由。"""

from __future__ import annotations

from fastapi import APIRouter, Depends

from schemas.dictionary import DictionaryResponse
from service_dictionary import DictionaryService

router = APIRouter(prefix="/api/dictionary", tags=["dictionary"])


def get_service() -> DictionaryService:
    """占位函数；由 app.py 通过 dependency_overrides 注入实际服务。"""
    raise NotImplementedError("由 app.py 通过 dependency_overrides 注入")


@router.get("", response_model=DictionaryResponse)
def dictionary(service: DictionaryService = Depends(get_service)) -> DictionaryResponse:
    """返回数据字典全部内容（静态口径 + 动态库结构）。"""
    return service.get_dictionary()
