"""仪表盘 PostgreSQL 连接配置。

配置优先级：环境变量 > 同目录 database.yaml > 默认值。
仅提供仪表盘所需的 pg_sqlalchemy_url()。
"""

from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Any
from urllib.parse import quote_plus


def _coerce(value: str) -> Any:
    text = value.strip()
    if text in {"", "null", "None"}:
        return ""
    if text.lower() == "true":
        return True
    if text.lower() == "false":
        return False
    if re.fullmatch(r"-?\d+", text):
        return int(text)
    if re.fullmatch(r"-?\d+\.\d+", text):
        return float(text)
    return text


def _read_db_config() -> dict[str, str]:
    yaml_path = Path(__file__).resolve().parent / "database.yaml"
    if not yaml_path.exists():
        return {}
    result: dict[str, Any] = {}
    in_db = False
    for raw in yaml_path.read_text(encoding="utf-8").splitlines():
        stripped = raw.strip()
        if not stripped or stripped.startswith("#"):
            continue
        if stripped.startswith("database:"):
            in_db = True
            continue
        if in_db:
            if ":" in stripped and not stripped.startswith(" "):
                break
            if ":" in stripped:
                k, v = stripped.split(":", 1)
                result[k.strip()] = _coerce(v.strip())
    return {k: str(v) for k, v in result.items()}


class DashboardDBConfig:
    def __init__(self) -> None:
        db = _read_db_config()
        self.host = os.environ.get("EMPLOYDATA_PG_HOST", db.get("host", "localhost"))
        self.port = int(os.environ.get("EMPLOYDATA_PG_PORT", db.get("port", "5432")))
        self.dbname = os.environ.get("EMPLOYDATA_PG_DBNAME", db.get("dbname", "Employ26"))
        self.user = os.environ.get("EMPLOYDATA_PG_USER", db.get("user", "postgres"))
        self.password = os.environ.get("EMPLOYDATA_PG_PASSWORD", db.get("password", ""))

    def pg_sqlalchemy_url(self) -> str:
        user = quote_plus(self.user)
        pwd = quote_plus(self.password)
        auth = f"{user}:{pwd}" if pwd else user
        return f"postgresql+psycopg://{auth}@{self.host}:{self.port}/{self.dbname}"


_config: DashboardDBConfig | None = None


def get_db_config() -> DashboardDBConfig:
    global _config
    if _config is None:
        _config = DashboardDBConfig()
    return _config
