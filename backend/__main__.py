"""命令行入口：python -m src.dashboard_api 启动 uvicorn。"""

from __future__ import annotations

import uvicorn

from config import get_settings


def main() -> None:
    """按配置启动 uvicorn（默认仅监听本机回环，供前端代理）。"""
    settings = get_settings()
    uvicorn.run(
        "src.dashboard_api.app:app",
        host=settings.host,
        port=settings.port,
        reload=False,
    )


if __name__ == "__main__":
    main()
