from __future__ import annotations

import unittest
from unittest.mock import patch

from cache import TTLCache
import service_detail as service_detail_module
import service_jobs as service_jobs_module
from service_detail import DetailService
from service_jobs import JobsService


def _jobs_payload(total: int) -> dict[str, object]:
    return {
        "platform": [],
        "city_top": [],
        "education": [],
        "experience": [],
        "industry_top": [],
        "company_size": [],
        "total_filtered": total,
    }


class StructuredCacheIdentityTests(unittest.TestCase):
    def test_jobs_filter_delimiters_cannot_alias_a_different_filter_set(self) -> None:
        cache = TTLCache(ttl_seconds=3600)
        service = JobsService(cache)
        calls: list[dict[str, object]] = []

        def fetch(filters: dict[str, object]) -> dict[str, object]:
            calls.append(filters)
            return _jobs_payload(1 if filters["industry"] is None else 2)

        with patch.object(service_jobs_module.jobs_sql, "fetch_distributions", side_effect=fetch):
            delimiter_value = service.get_distributions({"city": "深圳,industry=教育"})
            separate_filters = service.get_distributions({"city": "深圳", "industry": "教育"})

        self.assertEqual(delimiter_value.total_filtered, 1)
        self.assertEqual(separate_filters.total_filtered, 2)
        self.assertEqual(len(calls), 2)

    def test_detail_keyword_delimiters_cannot_alias_a_different_query(self) -> None:
        cache = TTLCache(ttl_seconds=3600)
        service = DetailService(cache)
        calls: list[tuple[str | None, dict[str, object]]] = []

        def fetch(
            page: int,
            page_size: int,
            sort: str | None,
            order: str | None,
            keyword: str | None,
            filters: dict[str, object],
        ) -> dict[str, object]:
            del sort, order
            calls.append((keyword, filters))
            return {
                "rows": [],
                "total": 1 if keyword is None else 2,
                "page": page,
                "page_size": page_size,
                "total_is_estimate": False,
            }

        with patch.object(service_detail_module.detail_sql, "fetch_records", side_effect=fetch):
            delimiter_value = service.get_records(
                {"city": "深圳,kw=ai"}, None, None, None, 1, 50
            )
            separate_query = service.get_records(
                {"city": "深圳"}, "ai", None, None, 1, 50
            )

        self.assertEqual(delimiter_value.total, 1)
        self.assertEqual(separate_query.total, 2)
        self.assertEqual(len(calls), 2)


if __name__ == "__main__":
    unittest.main()
