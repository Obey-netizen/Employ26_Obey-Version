"""Local, server-owned snapshots of successful public dashboard queries."""

from __future__ import annotations

import json
import secrets
import threading
from pathlib import Path

from query_contracts import DashboardQueryResult


class FrozenQuerySourceStore:
    """Persist result snapshots without exposing any cache or physical-source metadata."""

    def __init__(self, storage_path: Path | None = None) -> None:
        self._storage_path = storage_path
        self._lock = threading.RLock()
        self._sources: dict[str, dict[str, object]] = self._load()

    def freeze(self, result: DashboardQueryResult) -> str:
        """Store a deep, JSON-safe snapshot and return an opaque public handle."""

        source_id = "src-" + secrets.token_urlsafe(18)
        with self._lock:
            self._sources[source_id] = result.model_dump(mode="json")
            self._persist()
        return source_id

    def get(self, source_id: str) -> DashboardQueryResult | None:
        """Return a fresh model copy so callers cannot mutate the frozen snapshot."""

        with self._lock:
            snapshot = self._sources.get(source_id)
            return DashboardQueryResult.model_validate(snapshot) if snapshot is not None else None

    def _load(self) -> dict[str, dict[str, object]]:
        if self._storage_path is None or not self._storage_path.exists():
            return {}
        payload = json.loads(self._storage_path.read_text(encoding="utf-8"))
        if not isinstance(payload, dict):
            raise ValueError("冻结查询来源存储格式无效")
        return {str(key): value for key, value in payload.items() if isinstance(value, dict)}

    def _persist(self) -> None:
        if self._storage_path is None:
            return
        self._storage_path.parent.mkdir(parents=True, exist_ok=True)
        temporary_path = self._storage_path.with_suffix(".tmp")
        temporary_path.write_text(
            json.dumps(self._sources, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
        temporary_path.replace(self._storage_path)
