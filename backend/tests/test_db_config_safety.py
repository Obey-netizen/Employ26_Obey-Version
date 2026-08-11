"""数据库副本目标与只读会话配置的安全边界测试。"""

from __future__ import annotations

import os
import unittest
from unittest.mock import patch

from db_config import (
    APPROVED_ANALYTICS_DATABASE,
    READ_ONLY_SESSION_OPTIONS,
    DashboardDBConfig,
)


class DashboardDBConfigSafetyTests(unittest.TestCase):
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
