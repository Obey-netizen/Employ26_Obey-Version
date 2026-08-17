"""Report route safety tests for unverified PDF output."""

from __future__ import annotations

import unittest

from fastapi import FastAPI
from fastapi.testclient import TestClient

from routers import report


class _ReportServiceStub:
    def overview(self) -> str:
        return "# 测试报告\n"


class ReportRouterSafetyTests(unittest.TestCase):
    def setUp(self) -> None:
        app = FastAPI()
        app.include_router(report.router)
        app.dependency_overrides[report.get_service] = lambda: _ReportServiceStub()
        self.client = TestClient(app)

    def test_markdown_report_remains_available_without_pdf_runtime(self) -> None:
        response = self.client.get("/api/report/overview?fmt=md")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["content-type"], "text/markdown; charset=utf-8")
        self.assertIn("测试报告", response.text)

    def test_unverified_pdf_format_is_explicitly_unavailable(self) -> None:
        response = self.client.get("/api/report/overview?fmt=pdf")

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["detail"], "PDF 导出尚未完成正式工程核验")


if __name__ == "__main__":
    unittest.main()
