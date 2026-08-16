"""数据库副本目标与只读会话配置的安全边界测试。"""

from __future__ import annotations

import os
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

import db
from db_config import (
    APPROVED_ANALYTICS_DATABASE,
    READ_ONLY_SESSION_OPTIONS,
    DashboardDBConfig,
    _read_db_config,
)


class DashboardDBConfigSafetyTests(unittest.TestCase):
    def test_indented_database_yaml_values_are_loaded(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            config_path = Path(temp_dir) / "database.yaml"
            config_path.write_text(
                """database:
  host: 10.20.30.40
  port: 5544
  dbname: Employ26
  user: readonly_test
  password: test-only-secret
cache:
  ttl: 60
""",
                encoding="utf-8",
            )

            with patch("db_config.__file__", str(Path(temp_dir) / "db_config.py")):
                values = _read_db_config()

        self.assertEqual(
            values,
            {
                "host": "10.20.30.40",
                "port": "5544",
                "dbname": "Employ26",
                "user": "readonly_test",
                "password": "test-only-secret",
            },
        )

    def test_approved_analytics_copy_is_accepted(self) -> None:
        with patch.dict(
            os.environ,
            {"EMPLOYDATA_PG_DBNAME": APPROVED_ANALYTICS_DATABASE},
            clear=False,
        ):
            config = DashboardDBConfig()

        self.assertEqual(config.dbname, "Employ26")
        self.assertEqual(
            config.pg_connect_args(),
            {"options": READ_ONLY_SESSION_OPTIONS, "connect_timeout": 4},
        )
        self.assertIn("default_transaction_read_only=on", READ_ONLY_SESSION_OPTIONS)

    def test_upstream_eps_database_is_rejected(self) -> None:
        with patch.dict(
            os.environ,
            {"EMPLOYDATA_PG_DBNAME": "eps"},
            clear=False,
        ):
            with self.assertRaisesRegex(RuntimeError, "仅允许 Employ26 分析副本"):
                DashboardDBConfig()

    def test_unapproved_database_is_rejected(self) -> None:
        with patch.dict(
            os.environ,
            {"EMPLOYDATA_PG_DBNAME": "postgres"},
            clear=False,
        ):
            with self.assertRaisesRegex(RuntimeError, "数据库安全边界拒绝连接"):
                DashboardDBConfig()

    def test_fetch_rows_sets_statement_timeout_with_bound_text(self) -> None:
        class _FakeResult:
            def mappings(self) -> list[dict[str, object]]:
                return [{"value": 1}]

        class _FakeTransaction:
            def __enter__(self) -> "_FakeTransaction":
                return self

            def __exit__(self, exc_type: object, exc: object, tb: object) -> None:
                return None

        class _FakeConnection:
            def __init__(self) -> None:
                self.calls: list[tuple[str, dict[str, object]]] = []

            def begin(self) -> _FakeTransaction:
                return _FakeTransaction()

            def execute(self, sql: object, params: dict[str, object] | None = None) -> _FakeResult:
                self.calls.append((str(sql), params or {}))
                return _FakeResult()

        class _FakeContext:
            def __init__(self, connection: _FakeConnection) -> None:
                self.connection = connection

            def __enter__(self) -> _FakeConnection:
                return self.connection

            def __exit__(self, exc_type: object, exc: object, tb: object) -> None:
                return None

        class _FakeEngine:
            def __init__(self) -> None:
                self.connection = _FakeConnection()

            def connect(self) -> _FakeContext:
                return _FakeContext(self.connection)

        fake_engine = _FakeEngine()
        with patch("db.get_engine", return_value=fake_engine):
            db.fetch_rows("SELECT 1 AS value", statement_timeout_ms=2500)

        self.assertIn("set_config('statement_timeout'", fake_engine.connection.calls[0][0])
        self.assertEqual(
            fake_engine.connection.calls[0][1]["statement_timeout_text"],
            "2500ms",
        )

    def test_fetch_rows_checks_total_deadline_through_materialization(self) -> None:
        class _FakeResult:
            def mappings(self) -> list[dict[str, object]]:
                return [{"value": 1}]

        class _FakeTransaction:
            def __enter__(self) -> "_FakeTransaction":
                return self

            def __exit__(self, exc_type: object, exc: object, tb: object) -> None:
                return None

        class _FakeConnection:
            def begin(self) -> _FakeTransaction:
                return _FakeTransaction()

            def execute(self, sql: object, params: dict[str, object] | None = None) -> _FakeResult:
                return _FakeResult()

        class _FakeContext:
            def __enter__(self) -> _FakeConnection:
                return _FakeConnection()

            def __exit__(self, exc_type: object, exc: object, tb: object) -> None:
                return None

        class _FakeEngine:
            def connect(self) -> _FakeContext:
                return _FakeContext()

        with patch("db.get_engine", return_value=_FakeEngine()):
            with patch("db.monotonic", side_effect=[0.0, 0.0, 0.0, 0.0, 0.2]):
                with self.assertRaisesRegex(TimeoutError, "数据库请求超过允许的总时限"):
                    db.fetch_rows("SELECT 1 AS value", request_timeout_ms=100)

    def test_fetch_rows_connection_acquisition_honors_remaining_budget_instead_of_waiting_fixed_timeout(self) -> None:
        class _FakeConnection:
            def __enter__(self) -> "_FakeConnection":
                return self

            def __exit__(self, exc_type: object, exc: object, tb: object) -> None:
                return None

            def begin(self) -> "_FakeConnection":
                return self

            def execute(self, sql: object, params: dict[str, object] | None = None) -> object:
                raise AssertionError("timed-out acquisition must not reach execute")

            def mappings(self) -> list[dict[str, object]]:
                return [{"value": 1}]

            def close(self) -> None:
                return None

        class _FakeEngine:
            def connect(self) -> _FakeConnection:
                time.sleep(4.1)
                return _FakeConnection()

        started_at = time.monotonic()
        with patch("db.get_engine", return_value=_FakeEngine()):
            with self.assertRaisesRegex(TimeoutError, "数据库请求超过允许的总时限"):
                db.fetch_rows("SELECT 1 AS value", request_timeout_ms=500)
        elapsed = time.monotonic() - started_at

        self.assertLess(elapsed, 2.0)


if __name__ == "__main__":
    unittest.main()
