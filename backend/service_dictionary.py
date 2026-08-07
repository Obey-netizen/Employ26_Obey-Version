"""数据字典服务：静态口径 + 动态库结构聚合缓存。"""

from __future__ import annotations

from cache import TTLCache
from queries import dictionary_sql
from schemas.dictionary import DictionaryResponse

_KEY = "dictionary:all"


class DictionaryService:
    """封装数据字典查询与缓存。"""

    def __init__(self, cache: TTLCache) -> None:
        """初始化。

        Args:
            cache: 进程内 TTL 缓存实例。
        """
        self._cache = cache

    def get_dictionary(self) -> DictionaryResponse:
        """获取完整字典响应（优先缓存）。"""
        data = self._cache.get_or_set(_KEY, dictionary_sql.fetch_dictionary)
        return DictionaryResponse(**data)

    def prewarm(self) -> None:
        """预热缓存（在 app.py lifespan 中串行调用）。"""
        self.get_dictionary()
