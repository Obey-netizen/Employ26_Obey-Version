"""Server-authoritative research analysis blocks backed by frozen query sources."""

from __future__ import annotations

import json
import secrets
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from pydantic import AliasChoices, BaseModel, ConfigDict, Field

from query_contracts import DashboardQueryResult


class _Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)


class CreateResearchAnalysisBlock(_Contract):
    source_id: str = Field(pattern=r"^src-[A-Za-z0-9_-]{16,128}$")
    title: str | None = Field(default=None, max_length=120)
    user_note: str | None = Field(default=None, max_length=2_000)


class ResearchAnalysisBlock(_Contract):
    id: str
    kind: str = "query-result"
    title: str
    user_note: str = Field(serialization_alias="userNote")
    created_at: str = Field(serialization_alias="createdAt")
    revision: int = Field(ge=1)
    query_reference: dict[str, Any] = Field(serialization_alias="queryReference")
    table_reference: dict[str, Any] = Field(serialization_alias="tableReference")
    chart_reference: dict[str, Any] = Field(serialization_alias="chartReference")


class UpdateResearchAnalysisBlock(_Contract):
    title: str | None = Field(default=None, max_length=120)
    user_note: str | None = Field(
        default=None,
        max_length=2_000,
        validation_alias=AliasChoices("user_note", "userNote"),
    )
    revision: int = Field(ge=1)


class ResearchAnalysisBlockStore:
    """Persist only server-constructed blocks; callers never supply frozen row data."""

    def __init__(self, storage_path: Path | None = None) -> None:
        self._storage_path = storage_path
        self._lock = threading.RLock()
        self._blocks_by_research: dict[str, list[dict[str, Any]]] = self._load()

    def create(
        self,
        research_id: str,
        source: DashboardQueryResult,
        *,
        title: str | None,
        user_note: str | None,
    ) -> ResearchAnalysisBlock:
        block = ResearchAnalysisBlock(
            id="blk-" + secrets.token_urlsafe(12),
            title=title.strip() if title and title.strip() else "已冻结查询结果",
            user_note=user_note.strip() if user_note else "",
            created_at=datetime.now(timezone.utc).isoformat(),
            revision=1,
            query_reference={
                "period": source.period.model_dump(mode="json") if source.period else None,
                "filters": [item.model_dump(mode="json") for item in source.filters],
                "dataUpdatedAt": source.data_updated_at.isoformat() if source.data_updated_at else None,
                "correlationId": source.correlation_id,
            },
            table_reference={"rows": source.table_data},
            chart_reference={"rows": source.chart_data},
        )
        with self._lock:
            self._blocks_by_research.setdefault(research_id, []).append(block.model_dump(mode="json"))
            self._persist()
        return block

    def list(self, research_id: str) -> list[ResearchAnalysisBlock]:
        """Return only stored server-built blocks for one research record."""

        with self._lock:
            return [ResearchAnalysisBlock.model_validate(block) for block in self._blocks_by_research.get(research_id, [])]

    def revise(
        self,
        research_id: str,
        block_id: str,
        patch: UpdateResearchAnalysisBlock,
    ) -> tuple[str, ResearchAnalysisBlock | None]:
        """Apply a title/note revision only when the client holds the current revision."""

        with self._lock:
            blocks = self._blocks_by_research.get(research_id, [])
            for index, raw_block in enumerate(blocks):
                block = ResearchAnalysisBlock.model_validate(raw_block)
                if block.id != block_id:
                    continue
                if block.revision != patch.revision:
                    return "revision_conflict", block
                updated = block.model_copy(update={
                    "title": patch.title.strip() if patch.title and patch.title.strip() else block.title,
                    "user_note": patch.user_note.strip() if patch.user_note is not None else block.user_note,
                    "revision": block.revision + 1,
                })
                blocks[index] = updated.model_dump(mode="json")
                self._persist()
                return "updated", updated
        return "not_found", None

    def remove(self, research_id: str, block_id: str) -> list[ResearchAnalysisBlock] | None:
        """Remove one stored block and return the remaining server-owned collection."""

        with self._lock:
            blocks = self._blocks_by_research.get(research_id, [])
            if not any(ResearchAnalysisBlock.model_validate(block).id == block_id for block in blocks):
                return None
            self._blocks_by_research[research_id] = [
                block for block in blocks if ResearchAnalysisBlock.model_validate(block).id != block_id
            ]
            self._persist()
            return self.list(research_id)

    def _load(self) -> dict[str, list[dict[str, Any]]]:
        if self._storage_path is None or not self._storage_path.exists():
            return {}
        payload = json.loads(self._storage_path.read_text(encoding="utf-8"))
        if not isinstance(payload, dict):
            raise ValueError("研究分析块存储格式无效")
        return {
            str(research_id): blocks
            for research_id, blocks in payload.items()
            if isinstance(blocks, list) and all(isinstance(block, dict) for block in blocks)
        }

    def _persist(self) -> None:
        if self._storage_path is None:
            return
        self._storage_path.parent.mkdir(parents=True, exist_ok=True)
        temporary_path = self._storage_path.with_suffix(".tmp")
        temporary_path.write_text(
            json.dumps(self._blocks_by_research, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
        temporary_path.replace(self._storage_path)
