"""Application assembly must not require an unverified output runtime."""

from __future__ import annotations

import unittest

from fastapi.testclient import TestClient


class ApplicationStartupTests(unittest.TestCase):
    def test_application_can_be_created_without_pdf_export_dependency(self) -> None:
        from app import create_app

        app = create_app()

        client = TestClient(app)
        self.assertEqual(client.get("/api/health").status_code, 200)
        # A validation error rather than 404 proves the nested export router
        # was registered on this FastAPI version.
        self.assertEqual(client.post("/api/exports/jobs", json={}).status_code, 422)


if __name__ == "__main__":
    unittest.main()
