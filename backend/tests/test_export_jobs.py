from __future__ import annotations

from datetime import datetime, timezone
from io import BytesIO
import unittest

from fastapi import FastAPI
from fastapi.testclient import TestClient
from openpyxl import load_workbook
from docx import Document
from pypdf import PdfReader
from zipfile import ZipFile

from export_jobs import ExportJobStore, ExportUnavailable
from frozen_query_sources import FrozenQuerySourceStore
from query_contracts import DashboardQueryResult
from research_analysis_blocks import ResearchAnalysisBlockStore
from routers import data_center, exports, research
from tests.test_query_registry import make_request


class ExportJobStoreTests(unittest.TestCase):
    def setUp(self) -> None:
        self.jobs = ExportJobStore(now=lambda: datetime(2026, 8, 16, tzinfo=timezone.utc))

    def test_cancelled_job_has_no_download_and_expired_job_retries_as_a_new_job(self) -> None:
        """Treating cancelled or expired export jobs as downloadable would bypass the lifecycle guard."""

        job = self.jobs.create(research_id="research-123", block_id="blk-123", format="csv")
        cancelled = self.jobs.cancel(job.id)
        with self.assertRaises(ExportUnavailable):
            self.jobs.download(cancelled.id)

        expired = self.jobs.expire(job.id)
        retry = self.jobs.retry(expired.id)
        self.assertNotEqual(retry.id, job.id)
        self.assertEqual(retry.parent_job_id, job.id)
        self.assertEqual(retry.stage, "queued")

    def test_completed_job_exposes_only_its_opaque_download_token(self) -> None:
        job = self.jobs.create(research_id="research-123", block_id="blk-123", format="csv")
        completed = self.jobs.complete(job.id)

        download = self.jobs.download(completed.id)
        self.assertEqual(download.block_id, "blk-123")
        self.assertRegex(download.token, r"^dl-[A-Za-z0-9_-]{16,}$")
        self.assertNotIn("research-123", download.token)


class ExportJobRouterTests(unittest.TestCase):
    def setUp(self) -> None:
        self.app = FastAPI()
        self.app.state.frozen_query_sources = FrozenQuerySourceStore()
        self.app.state.research_analysis_blocks = ResearchAnalysisBlockStore()
        self.app.state.export_jobs = ExportJobStore()
        self.app.include_router(data_center.router)
        self.app.include_router(research.router)
        self.app.include_router(exports.router)
        self.client = TestClient(self.app)

        def fake_executor(_plan: object, _request: object) -> DashboardQueryResult:
            return DashboardQueryResult(
                rows=[{"label": "深圳市", "value": 12}], period=None, filters=[], page=1, page_size=50,
                total=1, data_updated_at=None, chart_data=[{"label": "深圳市", "value": 12}],
                table_data=[{"label": "深圳市", "value": 12}], correlation_id="cor-export-job-test",
            )

        self.app.dependency_overrides[data_center.get_executor] = lambda: fake_executor

    def test_job_creation_refuses_nonexistent_block_and_generates_frozen_csv(self) -> None:
        missing = self.client.post("/api/exports/jobs", json={"research_id": "r1", "block_id": "blk-missing", "format": "csv"})
        self.assertEqual(missing.status_code, 404)

        query = self.client.post("/api/data-center/query", json=make_request().model_dump(mode="json"))
        block = self.client.post("/api/research/r1/blocks", json={"source_id": query.json()["frozen_source_id"]})
        created = self.client.post("/api/exports/jobs", json={"research_id": "r1", "block_id": block.json()["id"], "format": "csv"})
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json()["stage"], "completed")

    def test_completed_csv_job_requires_an_opaque_authorization_before_download(self) -> None:
        query = self.client.post("/api/data-center/query", json=make_request().model_dump(mode="json"))
        block = self.client.post("/api/research/r2/blocks", json={"source_id": query.json()["frozen_source_id"]})
        created = self.client.post(
            "/api/exports/jobs",
            json={"research_id": "r2", "block_id": block.json()["id"], "format": "csv"},
        )
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json()["stage"], "completed")

        authorization = self.client.post(f"/api/exports/jobs/{created.json()['id']}/download-authorization")
        self.assertEqual(authorization.status_code, 201)
        download_url = authorization.json()["download_url"]
        self.assertTrue(download_url.startswith("/api/exports/downloads/dl-"))
        self.assertNotIn(block.json()["id"], download_url)

        download = self.client.get(download_url)
        self.assertEqual(download.status_code, 200)
        self.assertEqual(download.headers["content-type"], "text/csv; charset=utf-8")
        self.assertEqual(download.headers["content-disposition"], 'attachment; filename="research-analysis.csv"')
        self.assertTrue(download.content.startswith(b"\xef\xbb\xbf"))
        self.assertIn("深圳市".encode("utf-8"), download.content)

    def test_completed_xlsx_job_downloads_a_parseable_research_workbook(self) -> None:
        query = self.client.post("/api/data-center/query", json=make_request().model_dump(mode="json"))
        block = self.client.post("/api/research/r3/blocks", json={"source_id": query.json()["frozen_source_id"]})
        created = self.client.post(
            "/api/exports/jobs",
            json={"research_id": "r3", "block_id": block.json()["id"], "format": "xlsx"},
        )
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json()["format"], "xlsx")
        self.assertEqual(created.json()["stage"], "completed")

        authorization = self.client.post(f"/api/exports/jobs/{created.json()['id']}/download-authorization")
        download = self.client.get(authorization.json()["download_url"])
        self.assertEqual(download.headers["content-type"], "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
        self.assertEqual(download.headers["content-disposition"], 'attachment; filename="research-analysis.xlsx"')
        workbook = load_workbook(BytesIO(download.content), data_only=False, keep_vba=False)
        self.assertEqual(workbook.sheetnames[:2], ["研究说明", "分析块索引"])

    def test_pdf_docx_and_zip_jobs_are_authorized_and_parseable(self) -> None:
        query = self.client.post("/api/data-center/query", json=make_request().model_dump(mode="json"))
        block = self.client.post("/api/research/r4/blocks", json={"source_id": query.json()["frozen_source_id"]})
        expected = {
            "pdf": ("application/pdf", "research-analysis.pdf"),
            "docx": ("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "research-analysis.docx"),
            "zip": ("application/zip", "research-analysis.zip"),
        }
        for export_format, (media_type, filename) in expected.items():
            created = self.client.post("/api/exports/jobs", json={
                "research_id": "r4", "block_id": block.json()["id"], "format": export_format,
            })
            self.assertEqual(created.status_code, 201)
            self.assertEqual(created.json()["stage"], "completed")
            authorization = self.client.post(f"/api/exports/jobs/{created.json()['id']}/download-authorization")
            download = self.client.get(authorization.json()["download_url"])
            self.assertEqual(download.headers["content-type"], media_type)
            self.assertEqual(download.headers["content-disposition"], f'attachment; filename="{filename}"')
            if export_format == "pdf":
                self.assertGreaterEqual(len(PdfReader(BytesIO(download.content)).pages), 1)
            elif export_format == "docx":
                self.assertGreaterEqual(len(Document(BytesIO(download.content)).paragraphs), 1)
            else:
                with ZipFile(BytesIO(download.content)) as archive:
                    self.assertIn("研究分析.xlsx", archive.namelist())


if __name__ == "__main__":
    unittest.main()
