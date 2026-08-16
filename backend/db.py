"""仪表盘后端数据库访问层。

基于项目统一的 PostgreSQL 连接配置创建只读 SQLAlchemy engine，
并提供查询与 EXPLAIN 校验辅助。所有 SQL 仅用于 SELECT 聚合。
"""

from __future__ import annotations

from functools import lru_cache
from threading import Event, Thread
from time import monotonic
from typing import Any

try:
    from sqlalchemy import create_engine, text
    from sqlalchemy.engine import Engine
except ModuleNotFoundError:  # pragma: no cover - exercised only in test env without SQLAlchemy
    create_engine = None
    Engine = Any

    def text(sql: str) -> str:
        return sql

from db_config import get_db_config


@lru_cache(maxsize=1)
def get_engine() -> Engine:
    """创建并缓存只读 SQLAlchemy engine。

    连接串统一来自 paths.pg_sqlalchemy_url()（psycopg3 驱动），
    开启 pool_pre_ping 防止失效连接。

    Returns:
        Engine: 进程内共享的 SQLAlchemy engine。
    """
    if create_engine is None:
        raise ModuleNotFoundError("sqlalchemy is required for live database access")
    config = get_db_config()
    url = config.pg_sqlalchemy_url()
    return create_engine(
        url,
        connect_args=config.pg_connect_args(),
        pool_pre_ping=True,
        pool_size=20,
        max_overflow=20,
        pool_timeout=4,
    )


def _validate_read_query(sql: str) -> None:
    """只允许内部单条 SELECT／WITH 查询进入数据库访问层。"""
    _reject_statement_stacking(sql)
    normalized = sql.lstrip().upper()
    if not (normalized.startswith("SELECT") or normalized.startswith("WITH")):
        raise ValueError("数据库访问层仅允许只读 SELECT／WITH 查询")


def _ensure_request_deadline(started_at: float, request_timeout_ms: int | None) -> None:
    if request_timeout_ms is None:
        return
    elapsed_ms = (monotonic() - started_at) * 1000
    if elapsed_ms > request_timeout_ms:
        raise TimeoutError("数据库请求超过允许的总时限")


def _apply_statement_deadline(conn: Any, statement_timeout_ms: int | None) -> None:
    if statement_timeout_ms is None:
        return
    conn.execute(
        text("SELECT set_config('statement_timeout', :statement_timeout_text, true)"),
        {"statement_timeout_text": f"{int(statement_timeout_ms)}ms"},
    )


def _connect_with_request_deadline(engine: Engine, request_timeout_ms: int | None) -> Any:
    if request_timeout_ms is None:
        return engine.connect()

    finished = Event()
    timed_out = Event()
    result: dict[str, Any] = {}
    failure: dict[str, BaseException] = {}

    def _open_connection() -> None:
        try:
            conn = engine.connect()
        except BaseException as exc:  # pragma: no cover - exercised via fake engines in tests
            failure["exc"] = exc
        else:
            if timed_out.is_set():
                close = getattr(conn, "close", None)
                if callable(close):
                    close()
            else:
                result["conn"] = conn
        finally:
            finished.set()

    thread = Thread(target=_open_connection, daemon=True)
    thread.start()
    if not finished.wait(request_timeout_ms / 1000):
        timed_out.set()
        raise TimeoutError("数据库请求超过允许的总时限")
    if "exc" in failure:
        raise failure["exc"]
    return result["conn"]


def fetch_rows(
    sql: str,
    params: dict[str, Any] | None = None,
    *,
    request_timeout_ms: int | None = None,
    statement_timeout_ms: int | None = None,
) -> list[dict[str, Any]]:
    """执行 SELECT 并返回字典行列表。

    Args:
        sql: 待执行的 SQL 文本（仅 SELECT）。
        params: 绑定参数，默认无。

    Returns:
        list[dict]: 每行以列名为键的字典。
    """
    _validate_read_query(sql)
    started_at = monotonic()
    _ensure_request_deadline(started_at, request_timeout_ms)
    with _connect_with_request_deadline(get_engine(), request_timeout_ms) as conn:
        _ensure_request_deadline(started_at, request_timeout_ms)
        with conn.begin():
            _apply_statement_deadline(conn, statement_timeout_ms)
            _ensure_request_deadline(started_at, request_timeout_ms)
            result = conn.execute(text(sql), params or {})
            _ensure_request_deadline(started_at, request_timeout_ms)
            rows = [dict(row) for row in result.mappings()]
            _ensure_request_deadline(started_at, request_timeout_ms)
        return rows


def _reject_statement_stacking(sql: str) -> None:
    """拒绝多语句拼接，防止 EXPLAIN 前缀场景下的语句堆叠注入。

    EXPLAIN 前缀无法以参数绑定，故 explain() 仅接受受信任的内部单条 SQL。
    去除一个可选的尾随分号后，若文本中仍存在分号，则判定为多语句并拒绝。
    注意：该启发式不解析字符串字面量中的分号；本函数仅用于校验内部受信 SQL，
    不得用于任何用户可控/不受信输入。

    Args:
        sql: 待校验的 SQL 文本。

    Raises:
        ValueError: 当检测到多语句拼接时。
    """
    stripped = sql.strip().rstrip(";").strip()
    if ";" in stripped:
        raise ValueError("explain() 仅接受单条受信任 SQL，检测到多语句拼接")


def explain(sql: str, params: dict[str, Any] | None = None) -> str:
    """对 SQL 执行 EXPLAIN，用于在不跑全量数据的前提下校验结构。

    仅接受受信任的内部单条 SQL，不得接收用户可控/不受信输入，
    因为 EXPLAIN 前缀无法参数化绑定。

    EXPLAIN 会解析并规划查询，从而把表名、列名、中文双引号标识、
    jsonb 操作符、LATERAL 等校验到真实 schema，但不真正扫描数据。

    Args:
        sql: 待校验的 SQL 文本（仅单条 SELECT，受信任内部来源）。
        params: 绑定参数，默认无。

    Returns:
        str: EXPLAIN 计划文本（多行拼接）。
    """
    _validate_read_query(sql)
    with get_engine().connect() as conn:
        result = conn.execute(text(f"EXPLAIN {sql}"), params or {})
        return "\n".join(row[0] for row in result)
