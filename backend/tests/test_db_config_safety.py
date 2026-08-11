"""数据库副本目标与只读会话配置的安全边界测试。"""

from __future__ import annotations

import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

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
            {"options": READ_ONLY_SESSION_OPTIONS},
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


if __name__ == "__main__":
    unittest.main()
