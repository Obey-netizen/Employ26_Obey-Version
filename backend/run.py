"""仪表盘后端入口——以绝对导入方式启动 uvicorn。"""
from __future__ import annotations

import os
import sys

# 确保 backend 目录在 sys.path 中
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import app  # noqa: E402

# uvicorn 直接以 programmatic 方式启动，避免包导入问题
if __name__ == "__main__":
    import uvicorn

    host = os.environ.get("EMPLOYDATA_DASHBOARD_HOST", "127.0.0.1")
    port = int(os.environ.get("EMPLOYDATA_DASHBOARD_PORT", "8000"))
    uvicorn.run(app, host=host, port=port)
