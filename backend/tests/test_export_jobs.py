from __future__ import annotations

import csv
from datetime import datetime, timezone
from io import BytesIO, StringIO
import unittest

from fastapi import FastAPI
from fastapi.testclient import TestClient
from pypdf import PdfReader

from export_jobs import ExportArtifact, ExportJobStore, ExportUnavailable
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

    def test_issued_download_tokens_stop_resolving_after_cancel_or_expire(self) -> None:
        """A token outliving its job's terminal state would bypass cancellation and expiry."""

        for terminal_stage in ("cancelled", "expired"):
            with self.subTest(terminal_stage=terminal_stage):
                job = self.jobs.create(research_id="research-123", block_id="blk-123", format="csv")
                completed = self.jobs.store_artifact(
                    job.id,
                    ExportArtifact(content=b"frozen", media_type="text/csv", filename="frozen.csv"),
                )
                authorization = self.jobs.download(completed.id)

                if terminal_stage == "cancelled":
                    self.jobs.cancel(job.id)
                else:
                    self.jobs.expire(job.id)

                with self.assertRaises(ExportUnavailable):
                    self.jobs.store_artifact(
                        job.id,
                        ExportArtifact(content=b"late", media_type="text/csv", filename="late.csv"),
                    )
                with self.assertRaises(ExportUnavailable):
                    self.jobs.resolve_download(authorization.token)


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
        raw_block = self.app.state.research_analysis_blocks._blocks_by_research["r2"][0]
        raw_block["query_reference"].update({
            "period": {"kind": "month", "start": "2026-07-01", "end": "2026-07-31"},
            "filters": [{"field": "city", "label": "城市", "values": ["440300"]}],
            "dataUpdatedAt": "2026-08-01T03:04:05+00:00",
            "servicePath": "internal-service-path-sentinel",
        })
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
        rows = list(csv.DictReader(StringIO(download.content.decode("utf-8-sig"))))
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["research_id"], "r2")
        self.assertEqual(rows[0]["block_id"], block.json()["id"])
        self.assertEqual(rows[0]["frozen_at"], block.json()["createdAt"])
        self.assertEqual(rows[0]["query_period"], '{"end":"2026-07-31","kind":"month","start":"2026-07-01"}')
        self.assertEqual(rows[0]["query_filters"], '[{"field":"city","label":"城市","values":["440300"]}]')
        self.assertEqual(rows[0]["data_updated_at"], "2026-08-01T03:04:05+00:00")
        self.assertEqual(rows[0]["label"], "深圳市")
        self.assertEqual(rows[0]["value"], "12")
        self.assertNotIn("internal-service-path-sentinel", download.content.decode("utf-8-sig"))

    def test_markdown_csv_and_pdf_jobs_download_same_frozen_block(self) -> None:
        """Changing a route's source block or artifact contract would leak or mislabel an export."""

        query = self.client.post("/api/data-center/query", json=make_request().model_dump(mode="json"))
        block = self.client.post("/api/research/r4/blocks", json={"source_id": query.json()["frozen_source_id"]})
        raw_block = self.app.state.research_analysis_blocks._blocks_by_research["r4"][0]
        raw_block["query_reference"].update({
            "servicePath": "internal-service-path-sentinel",
            "downloadToken": "download-token-sentinel",
        })
        expected = {
            "markdown": ("text/markdown; charset=utf-8", "research-analysis.md"),
            "csv": ("text/csv; charset=utf-8", "research-analysis.csv"),
            "pdf": ("application/pdf", "research-analysis.pdf"),
        }
        for export_format, (media_type, filename) in expected.items():
            created = self.client.post("/api/exports/jobs", json={
                "research_id": "r4", "block_id": block.json()["id"], "format": export_format,
            })
            self.assertEqual(created.status_code, 201)
            self.assertEqual(created.json()["format"], export_format)
            self.assertEqual(created.json()["stage"], "completed")
            authorization = self.client.post(f"/api/exports/jobs/{created.json()['id']}/download-authorization")
            download = self.client.get(authorization.json()["download_url"])
            self.assertEqual(download.headers["content-type"], media_type)
            self.assertEqual(download.headers["content-disposition"], f'attachment; filename="{filename}"')
            if export_format == "markdown":
                text = download.content.decode("utf-8")
                self.assertIn("研究 ID：r4", text)
                self.assertIn(f"分析块 ID：{block.json()['id']}", text)
            elif export_format == "csv":
                self.assertTrue(download.content.startswith(b"\xef\xbb\xbf"))
                rows = list(csv.DictReader(StringIO(download.content.decode("utf-8-sig"))))
                self.assertEqual(rows[0]["research_id"], "r4")
                self.assertEqual(rows[0]["block_id"], block.json()["id"])
                self.assertEqual(rows[0]["label"], "深圳市")
            else:
                reader = PdfReader(BytesIO(download.content))
                self.assertGreaterEqual(len(reader.pages), 1)
                text = "\n".join(page.extract_text() or "" for page in reader.pages)
                self.assertIn("研究 ID：r4", text)
                self.assertIn(f"分析块 ID：{block.json()['id']}", text)
                self.assertNotIn("cor-export-job-test", text)
                self.assertNotIn("internal-service-path-sentinel", text)
                self.assertNotIn("download-token-sentinel", text)


if __name__ == "__main__":
    unittest.main()
