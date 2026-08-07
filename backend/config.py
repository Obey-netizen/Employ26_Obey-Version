"""仪表盘后端运行配置。

集中管理监听地址、缓存 TTL 与预热开关，遵循
显式参数 > EMPLOYDATA_* 环境变量 > 代码内兜底默认值 的优先级。
"""

from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    """后端运行配置。

    Attributes:
        host: uvicorn 监听地址，默认仅本机回环（仅供前端代理）。
        port: 后端端口。
        cache_ttl_seconds: 进程内聚合缓存存活秒数，默认 6 小时。
        prewarm_on_startup: 是否在启动 lifespan 中预热总览聚合。
    """

    host: str = "127.0.0.1"
    port: int = 8000
    cache_ttl_seconds: int = 86400 * 30  # 30 天，数据静态无需频繁刷新
    prewarm_on_startup: bool = True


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
            os.environ.get("EMPLOYDATA_DASHBOARD_CACHE_TTL", "21600")
        ),
        prewarm_on_startup=prewarm not in ("0", "false", "no"),
    )
