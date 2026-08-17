from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from frozen_query_sources import FrozenQuerySourceStore
from query_contracts import DashboardQueryResult


def make_result() -> DashboardQueryResult:
    return DashboardQueryResult(
        rows=[{"label": "深圳市", "value": 12}],
        period=None,
        filters=[],
        page=1,
        page_size=50,
        total=1,
        data_updated_at=None,
        chart_data=[{"label": "深圳市", "value": 12}],
        table_data=[{"label": "深圳市", "value": 12}],
        correlation_id="cor-frozen-source-test",
    )


class FrozenQuerySourceStoreTests(unittest.TestCase):
    def test_freeze_persists_an_immutable_query_snapshot(self) -> None:
        """Returning the original result would let later browser-facing mutations rewrite an export source."""

        with tempfile.TemporaryDirectory() as directory:
            store = FrozenQuerySourceStore(Path(directory) / "sources.json")
            result = make_result()

            source_id = store.freeze(result)
            result.table_data[0]["value"] = 999
            reloaded = FrozenQuerySourceStore(Path(directory) / "sources.json")

            self.assertRegex(source_id, r"^src-[A-Za-z0-9_-]{16,}$")
            self.assertEqual(reloaded.get(source_id).table_data, [{"label": "深圳市", "value": 12}])


if __name__ == "__main__":
    unittest.main()
