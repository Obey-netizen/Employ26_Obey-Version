"""本地数据版本发布状态。"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import threading
from typing import Callable, Literal


DataVersionStatus = Literal["candidate", "published", "failed"]


@dataclass(frozen=True)
class DataVersion:
    id: str
    updated_at: datetime
    status: DataVersionStatus


class DataVersionStore:
    """只在审计通过后切换当前已发布数据版本。"""

    def __init__(self, initial: DataVersion | None = None) -> None:
        self._lock = threading.Lock()
        self._published = initial or DataVersion(
            id="bootstrap-local",
            updated_at=datetime.now(timezone.utc),
            status="published",
        )

    def current(self) -> DataVersion:
        with self._lock:
            return self._published

    def publish_candidate(
        self,
        *,
        version_id: str,
        updated_at: datetime,
        audit: Callable[[DataVersion], bool],
        prewarm: Callable[[DataVersion], None] | None = None,
    ) -> DataVersion:
        candidate = DataVersion(
            id=version_id,
            updated_at=updated_at,
            status="candidate",
        )
        try:
            approved = audit(candidate)
        except Exception:
            approved = False
        if not approved:
            return DataVersion(
                id=version_id,
                updated_at=updated_at,
                status="failed",
            )

        published = DataVersion(
            id=version_id,
            updated_at=updated_at,
            status="published",
        )
        with self._lock:
            self._published = published
        if prewarm is not None:
            prewarm(published)
        return published
