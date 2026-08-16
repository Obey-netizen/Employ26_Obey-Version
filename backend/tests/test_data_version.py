from __future__ import annotations

import unittest
from datetime import datetime, timezone

from config import Settings
from data_version import DataVersion, DataVersionStore


class DataVersionStoreTests(unittest.TestCase):
    def test_successful_audit_publishes_new_version_and_triggers_prewarm(self) -> None:
        initial = DataVersion(
            id="dv-2026-07",
            updated_at=datetime(2026, 7, 31, 23, 59, tzinfo=timezone.utc),
            status="published",
        )
        store = DataVersionStore(initial)
        prewarmed: list[str] = []

        published = store.publish_candidate(
            version_id="dv-2026-08",
            updated_at=datetime(2026, 8, 15, 10, 30, tzinfo=timezone.utc),
            audit=lambda candidate: candidate.id == "dv-2026-08",
            prewarm=lambda version: prewarmed.append(version.id),
        )

        self.assertEqual(published.id, "dv-2026-08")
        self.assertEqual(published.status, "published")
        self.assertEqual(store.current().id, "dv-2026-08")
        self.assertEqual(prewarmed, ["dv-2026-08"])

    def test_failed_candidate_keeps_current_published_version_usable(self) -> None:
        initial = DataVersion(
            id="dv-2026-07",
            updated_at=datetime(2026, 7, 31, 23, 59, tzinfo=timezone.utc),
            status="published",
        )
        store = DataVersionStore(initial)

        failed = store.publish_candidate(
            version_id="dv-2026-08-bad",
            updated_at=datetime(2026, 8, 15, 10, 30, tzinfo=timezone.utc),
            audit=lambda candidate: candidate.id != "dv-2026-08-bad",
        )

        self.assertEqual(failed.status, "failed")
        self.assertEqual(store.current(), initial)

    def test_candidate_audit_exception_also_preserves_current_version(self) -> None:
        initial = DataVersion(
            id="dv-2026-07",
            updated_at=datetime(2026, 7, 31, 23, 59, tzinfo=timezone.utc),
            status="published",
        )
        store = DataVersionStore(initial)

        def broken_audit(_: DataVersion) -> bool:
            raise RuntimeError("audit exploded")

        failed = store.publish_candidate(
            version_id="dv-2026-08-error",
            updated_at=datetime(2026, 8, 15, 10, 30, tzinfo=timezone.utc),
            audit=broken_audit,
        )

        self.assertEqual(failed.status, "failed")
        self.assertEqual(store.current(), initial)

    def test_settings_default_to_local_single_process_cache_limits(self) -> None:
        settings = Settings()

        self.assertEqual(settings.query_cache_max_entries, 512)
        self.assertEqual(settings.query_cache_max_bytes, 128 * 1024 * 1024)
        self.assertEqual(settings.prewarm_concurrency_limit, 1)


if __name__ == "__main__":
    unittest.main()
