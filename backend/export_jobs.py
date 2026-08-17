"""In-memory lifecycle guards for exports derived from frozen analysis blocks."""

from __future__ import annotations

import secrets
from dataclasses import dataclass, replace
from datetime import datetime, timedelta, timezone
from typing import Callable, Literal


ExportStage = Literal["queued", "generating", "completed", "failed", "cancelled", "expired"]
ExportFormat = Literal["markdown", "csv", "pdf"]
_TERMINAL_STAGES: frozenset[ExportStage] = frozenset({"cancelled", "expired"})


class ExportUnavailable(RuntimeError):
    """Raised when a job cannot safely authorize a download."""


@dataclass(frozen=True)
class ExportJob:
    id: str
    research_id: str
    block_id: str
    format: ExportFormat
    stage: ExportStage
    created_at: datetime
    expires_at: datetime
    parent_job_id: str | None = None


@dataclass(frozen=True)
class DownloadAuthorization:
    block_id: str
    token: str


@dataclass(frozen=True)
class ExportArtifact:
    """A generated artifact held privately until an exact job is authorized."""

    content: bytes
    media_type: str
    filename: str


class ExportJobStore:
    """Keep lifecycle state private; the eventual router authorizes exact frozen-block downloads."""

    def __init__(self, now: Callable[[], datetime] | None = None) -> None:
        self._now = now or (lambda: datetime.now(timezone.utc))
        self._jobs: dict[str, ExportJob] = {}
        self._artifacts: dict[str, ExportArtifact] = {}
        self._download_tokens: dict[str, tuple[str, datetime]] = {}

    def create(self, *, research_id: str, block_id: str, format: ExportFormat) -> ExportJob:
        created_at = self._now()
        job = ExportJob(
            id="job-" + secrets.token_urlsafe(12),
            research_id=research_id,
            block_id=block_id,
            format=format,
            stage="queued",
            created_at=created_at,
            expires_at=created_at + timedelta(days=7),
        )
        self._jobs[job.id] = job
        return job

    def complete(self, job_id: str) -> ExportJob:
        return self._replace_stage(job_id, "completed")

    def store_artifact(self, job_id: str, artifact: ExportArtifact) -> ExportJob:
        """Persist an already rendered artifact and make its job downloadable."""

        if self._require(job_id).stage in _TERMINAL_STAGES:
            raise ExportUnavailable("已取消或已过期导出任务不能恢复为已完成")
        self._artifacts[job_id] = artifact
        return self.complete(job_id)

    def cancel(self, job_id: str) -> ExportJob:
        return self._replace_stage(job_id, "cancelled")

    def expire(self, job_id: str) -> ExportJob:
        return self._replace_stage(job_id, "expired")

    def retry(self, job_id: str) -> ExportJob:
        prior = self._require(job_id)
        if prior.stage != "expired":
            raise ExportUnavailable("只有已过期导出任务可以重试")
        retry = self.create(research_id=prior.research_id, block_id=prior.block_id, format=prior.format)
        retry = replace(retry, parent_job_id=prior.id)
        self._jobs[retry.id] = retry
        return retry

    def download(self, job_id: str) -> DownloadAuthorization:
        job = self._require(job_id)
        if job.stage != "completed" or self._now() >= job.expires_at:
            raise ExportUnavailable("当前导出任务不可下载")
        token = "dl-" + secrets.token_urlsafe(18)
        self._download_tokens[token] = (job.id, min(job.expires_at, self._now() + timedelta(minutes=15)))
        return DownloadAuthorization(block_id=job.block_id, token=token)

    def resolve_download(self, token: str) -> ExportArtifact:
        """Resolve a short-lived opaque authorization into exactly one artifact."""

        authorization = self._download_tokens.get(token)
        if authorization is None:
            raise ExportUnavailable("下载授权不存在或已失效")
        job_id, authorization_expires_at = authorization
        job = self._require(job_id)
        if (
            job.stage != "completed"
            or self._now() >= authorization_expires_at
            or self._now() >= job.expires_at
        ):
            self._download_tokens.pop(token, None)
            raise ExportUnavailable("下载授权不存在或已失效")
        try:
            return self._artifacts[job_id]
        except KeyError as exc:
            raise ExportUnavailable("导出产物尚未生成") from exc

    def get(self, job_id: str) -> ExportJob:
        """Return lifecycle state without exposing a download authorization."""

        return self._require(job_id)

    def _replace_stage(self, job_id: str, stage: ExportStage) -> ExportJob:
        current = self._require(job_id)
        if current.stage in _TERMINAL_STAGES and stage == "completed":
            raise ExportUnavailable("已取消或已过期导出任务不能恢复为已完成")
        job = replace(current, stage=stage)
        self._jobs[job_id] = job
        if stage in _TERMINAL_STAGES:
            self._download_tokens = {
                token: authorization
                for token, authorization in self._download_tokens.items()
                if authorization[0] != job_id
            }
        return job

    def _require(self, job_id: str) -> ExportJob:
        try:
            return self._jobs[job_id]
        except KeyError as exc:
            raise ExportUnavailable("导出任务不存在") from exc
