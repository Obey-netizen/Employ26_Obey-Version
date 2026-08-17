"""仪表盘后端运行配置。"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    """后端运行配置。

    Attributes:
        host: uvicorn 监听地址，默认仅本机回环（仅供前端代理）。
        port: 后端端口。
        cache_ttl_seconds: 旧接口兼容字段，仅在 legacy key 指纹中保留。
        query_cache_max_entries: 单进程缓存最大条目数。
        query_cache_max_bytes: 单进程缓存近似最大体积。
        interactive_concurrency_limit: 浏览器交互查询并发上限。
        export_concurrency_limit: 导出查询并发上限。
        prewarm_concurrency_limit: 预热查询并发上限。
        published_data_version: 当前已发布数据版本 ID。
        query_structure_version: 查询结构版本 ID。
        prewarm_on_startup: 是否在启动 lifespan 中预热总览聚合。
    """

    host: str = "127.0.0.1"
    port: int = 8000
    cache_ttl_seconds: int = 86400 * 30
    query_cache_max_entries: int = 512
    query_cache_max_bytes: int = 128 * 1024 * 1024
    interactive_concurrency_limit: int = 4
    export_concurrency_limit: int = 1
    prewarm_concurrency_limit: int = 1
    published_data_version: str = "bootstrap-local"
    query_structure_version: str = "query-v1"
    prewarm_on_startup: bool = True
    local_test_space: Path = Path(__file__).resolve().parent / ".test-space"


def get_settings() -> Settings:
    """从环境变量构造后端配置。

    读取 EMPLOYDATA_DASHBOARD_* 环境变量覆盖默认值，缺省时回退兜底默认。

    Returns:
        Settings: 解析后的只读配置对象。
    """
    prewarm = os.environ.get("EMPLOYDATA_DASHBOARD_PREWARM", "1").lower()
    return Settings(
        host=os.environ.get("EMPLOYDATA_DASHBOARD_HOST", "127.0.0.1"),
        port=int(os.environ.get("EMPLOYDATA_DASHBOARD_PORT", "8000")),
        cache_ttl_seconds=int(
            os.environ.get("EMPLOYDATA_DASHBOARD_CACHE_TTL", str(86400 * 30))
        ),
        query_cache_max_entries=int(
            os.environ.get("EMPLOYDATA_DASHBOARD_CACHE_MAX_ENTRIES", "512")
        ),
        query_cache_max_bytes=int(
            os.environ.get(
                "EMPLOYDATA_DASHBOARD_CACHE_MAX_BYTES",
                str(128 * 1024 * 1024),
            )
        ),
        interactive_concurrency_limit=int(
            os.environ.get("EMPLOYDATA_DASHBOARD_INTERACTIVE_LIMIT", "4")
        ),
        export_concurrency_limit=int(
            os.environ.get("EMPLOYDATA_DASHBOARD_EXPORT_LIMIT", "1")
        ),
        prewarm_concurrency_limit=int(
            os.environ.get("EMPLOYDATA_DASHBOARD_PREWARM_LIMIT", "1")
        ),
        published_data_version=os.environ.get(
            "EMPLOYDATA_DASHBOARD_PUBLISHED_DATA_VERSION",
            "bootstrap-local",
        ),
        query_structure_version=os.environ.get(
            "EMPLOYDATA_DASHBOARD_QUERY_STRUCTURE_VERSION",
            "query-v1",
        ),
        prewarm_on_startup=prewarm not in ("0", "false", "no"),
        local_test_space=Path(
            os.environ.get(
                "EMPLOYDATA_DASHBOARD_TEST_SPACE",
                str(Path(__file__).resolve().parent / ".test-space"),
            )
        ),
    )
