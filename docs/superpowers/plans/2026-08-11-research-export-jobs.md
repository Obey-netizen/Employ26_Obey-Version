# Employ26 v0.3 Research Export Jobs Implementation Plan

> **Superseded for the confirmed OBEY iteration:** [2026-08-15-obey-version-update.md](2026-08-15-obey-version-update.md) governs the capability-matrix gate and subsequent work. This document remains historical context only.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a server-authoritative, snapshot-based export center that creates traceable Markdown, CSV, and PDF artifacts without changing the read-only recruitment database.

**Architecture:** Next.js remains the authority for project test-space research and immutable snapshots. A Next.js gateway resolves the selected research or snapshot and submits a normalized source package to a new FastAPI export service; FastAPI reruns only a registered read-only research query, rejects a changed evidence fingerprint, renders all requested formats from the same response, and persists task metadata and artifacts in the Git-ignored server test space. Export task execution is asynchronous at the HTTP boundary and exposes explicit stages, cancellation, failure, retry, artifact download, and diagnostic correlation IDs.

**Tech Stack:** Next.js 16.2.9, React 19.2.4, TypeScript 5, FastAPI, Pydantic, Python 3.13, fpdf2, Python `unittest`, Node 24 built-in test runner, existing CSS design tokens.

## Global Constraints

- The shared fact base is recruitment information records; never relabel a record as a real vacancy, recruitment headcount, or employment count.
- Database access remains limited to the `Employ26` analysis copy with `default_transaction_read_only=on`; do not connect to or modify `eps`.
- Do not execute DDL, DML, migrations, materialized-view refreshes, or arbitrary SQL.
- An export must originate from a current research or immutable snapshot; changing or expanding the research scope is rejected.
- The export must show data/model/metric-dictionary/application versions and every known limitation; unavailable versions remain visibly unavailable.
- Quality-layer selections remain “recorded, not applied” until the registered source exposes real quality-tier columns.
- The UI remains light theme, flat work surface, small radii, no decorative animation, and obeys `prefers-reduced-motion`.
- Keyboard paths, accessible names, 44×44px touch targets, 8px adjacent spacing, 200% zoom, and 360/390/768/1024/1280/1440px checks are required.
- Test-space files and artifacts remain Git-ignored and must never contain credentials, full unredacted database logs, or arbitrary full recruitment detail.
- Each task follows RED → verify RED → GREEN → verify GREEN → refactor, and each commit has one theme with a stable decision number.

---

### Task 1: Freeze the last successful query in research and snapshots

**Files:**
- Modify: `frontend/lib/research.ts`
- Create: `frontend/lib/research-query-reference.ts`
- Modify: `frontend/components/research-workspace.tsx`
- Modify: `frontend/lib/research-store.ts`
- Create: `frontend/tests/research-query-reference.test.ts`

**Interfaces:**
- Consumes: `ResearchQueryRequest` and `ResearchQueryResponse` from `frontend/lib/api.ts`.
- Produces: `ResearchQueryReference`, `Research.lastSuccessfulQuery`, and snapshots that preserve the same reference.

- [ ] **Step 1: Write a failing pure-function test**

```ts
import assert from "node:assert/strict";
import test from "node:test";
import { createQueryReference } from "../lib/research-query-reference.ts";

test("freezes request and evidence identity without storing all result points", () => {
  const reference = createQueryReference(
    { metric: "recruitment_record_count", observation: "source_platform", group_by: "", context: { date_range: "", platforms: [], quality_layers: [], filters: [], comparison: "" } },
    { query_id: "query-1", metric: { id: "recruitment_record_count", name: "原始招聘信息记录数", unit: "条", definition: "招聘信息记录", additive: true }, observation: "source_platform", group_by: null, points: [{ id: "point-1" }], evidence: { id: "evidence-1", data_fingerprint: "sha256:abc", data_version: "materialized-view-refresh-version-unavailable", adapter_version: "adapter-v2", registry_query: "records-by-platform", source_view: "mv_dash_platform", source_columns: ["platform", "value"], city_mapping_version: null, executed_at: "2026-08-11T00:00:00Z", context: {} }, quality: { denominator: 10520753, denominator_label: "全部原始招聘信息记录", returned_value: 10520753, residual_or_not_returned: 0, completeness: "full_view", population: "all", quality_filter_applied: false, requested_quality_layers: [], city_mapping: null, limitations: [] } },
  );
  assert.equal(reference.evidenceId, "evidence-1");
  assert.equal(reference.dataFingerprint, "sha256:abc");
  assert.equal(reference.pointCount, 1);
  assert.equal("points" in reference, false);
});
```

- [ ] **Step 2: Run the test and verify RED**

Run: `node --experimental-strip-types --test tests/research-query-reference.test.ts`

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `lib/research-query-reference.ts`.

- [ ] **Step 3: Implement the minimal query-reference builder**

Create `frontend/lib/research-query-reference.ts` exporting:

```ts
export interface ResearchQueryReference {
  request: ResearchQueryRequest;
  queryId: string;
  evidenceId: string;
  dataFingerprint: string;
  dataVersion: string;
  adapterVersion: string;
  registryQuery: string;
  sourceView: string;
  sourceColumns: string[];
  executedAt: string;
  pointCount: number;
  returnedValue: number;
  denominator: number;
  unit: string;
  limitations: string[];
}

export function createQueryReference(request: ResearchQueryRequest, result: ResearchQueryResponse): ResearchQueryReference;
```

Use `structuredClone(request)` and copy only response metadata; do not store `result.points`.

- [ ] **Step 4: Persist the reference and prove snapshot immutability**

Add `lastSuccessfulQuery: ResearchQueryReference | null` to `Research`; initialize it to `null`; after a successful applied query, save the new reference with the evidence reference. Add a second test that mutates the live research reference after `addSnapshot` and asserts the snapshot copy remains unchanged. Use a temporary test-store root injected through `EMPLOY26_TEST_SPACE_DIR` so the test never touches the developer’s `.test-space`.

- [ ] **Step 5: Run focused and full checks**

Run:

```text
node --experimental-strip-types --test tests/research-query-reference.test.ts
node node_modules/typescript/bin/tsc --noEmit
node node_modules/eslint/bin/eslint.js .
```

Expected: all exit 0.

- [ ] **Step 6: Commit**

```text
git add frontend/lib/research.ts frontend/lib/research-query-reference.ts frontend/lib/research-store.ts frontend/components/research-workspace.tsx frontend/tests/research-query-reference.test.ts
git commit -m "feat(EXP-001): 冻结研究查询证据引用"
```

### Task 2: Define export contracts and deterministic rendering

**Files:**
- Create: `backend/schemas/exports.py`
- Create: `backend/export_rendering.py`
- Create: `backend/tests/test_export_rendering.py`
- Modify: `backend/service_report.py`

**Interfaces:**
- Consumes: `ResearchQueryRequest`, `ResearchQueryResponse`, and `_md_to_pdf`.
- Produces: `ExportSource`, `ExportConfig`, `ExportJob`, `render_markdown(source, query)`, `render_csv(source, query)`, and `render_pdf(markdown)`.

- [ ] **Step 1: Write failing rendering tests**

```py
class ExportRenderingTests(unittest.TestCase):
    def test_markdown_and_csv_share_snapshot_evidence_and_values(self) -> None:
        markdown = render_markdown(self.source, self.query)
        csv_text = render_csv(self.source, self.query)
        self.assertIn("快照编号：snapshot-1", markdown)
        self.assertIn("证据编号：evidence-1", markdown)
        self.assertIn("质量层选择仅记录，未作为数据库筛选应用", markdown)
        self.assertIn("51job,12", csv_text)
        self.assertIn("evidence-1", csv_text)

    def test_markdown_escapes_table_delimiters(self) -> None:
        self.query.points[0].label = "A|B"
        self.assertIn("A\\|B", render_markdown(self.source, self.query))
```

- [ ] **Step 2: Run and verify RED**

Run: `python -m unittest tests.test_export_rendering -v`

Expected: FAIL because `export_rendering` does not exist.

- [ ] **Step 3: Implement exact Pydantic contracts**

Define literals:

```py
ExportFormat = Literal["markdown", "csv", "pdf"]
ExportContentBlock = Literal["research_definition", "summary_table", "evidence", "human_interpretation", "methods", "limitations"]
ExportStage = Literal["queued", "validating", "querying", "rendering", "ready", "failed", "cancelled"]
```

`ExportSource` contains research ID/name/question, optional snapshot ID/name, definition, versions, interpretation, evidence references, and required `ResearchQueryRequest` plus expected evidence ID/fingerprint. `ExportConfig` requires at least one format and one content block, accepts only narrowing field selection, and records requested quality layers. `ExportJob` includes stable ID, attempt, parent job ID, stage, timestamps, safe error code/message, correlation ID, artifacts, and the complete immutable source/config package.

- [ ] **Step 4: Implement deterministic renderers**

Markdown must include title, generation time, research question, source research/snapshot IDs, range/platform/quality context, metric and unit, denominator and returned value, every point, evidence/source view/columns/fingerprint, all versions, human interpretation as authored content, methods, and limitations. CSV must start with UTF-8 BOM and include `group,label,value,unit,evidence_id,data_fingerprint,source_snapshot_id`. PDF must call the existing `_md_to_pdf` with the exact Markdown string.

- [ ] **Step 5: Run tests and PDF smoke check**

Run:

```text
python -m unittest tests.test_export_rendering -v
python -m unittest discover -s tests -v
```

Expected: all tests pass and the PDF buffer starts with `%PDF`.

- [ ] **Step 6: Commit**

```text
git add backend/schemas/exports.py backend/export_rendering.py backend/tests/test_export_rendering.py backend/service_report.py
git commit -m "feat(EXP-001): 建立可追溯导出格式"
```

### Task 3: Persist export jobs and enforce evidence consistency

**Files:**
- Create: `backend/export_store.py`
- Create: `backend/service_exports.py`
- Create: `backend/tests/test_export_service.py`

**Interfaces:**
- Consumes: `ResearchQueryService.execute`, `ExportSource`, `ExportConfig`, and the Task 2 renderers.
- Produces: `ExportJobStore` and `ExportJobService` with `create`, `run`, `list`, `get`, `cancel`, `retry`, and `artifact_path`.

- [ ] **Step 1: Write failing lifecycle tests**

Cover these exact behaviors with a temporary directory and a fake query service. The test body must use the public service methods and persisted metadata, not private fields:

```py
def test_job_reaches_ready_and_persists_artifacts(self):
    job = self.service.create(self.source, self.config)
    completed = self.service.run(job.id)
    self.assertEqual(completed.stage, "ready")
    self.assertEqual({item.format for item in completed.artifacts}, {"markdown", "csv", "pdf"})
    for artifact in completed.artifacts:
        self.assertTrue(self.service.artifact_path(completed.id, artifact.format).is_file())

def test_changed_fingerprint_fails_without_artifact(self):
    self.query.evidence.data_fingerprint = "sha256:changed"
    job = self.service.run(self.service.create(self.source, self.config).id)
    self.assertEqual(job.stage, "failed")
    self.assertEqual(job.error_code, "source_evidence_changed")
    self.assertFalse((self.root / "artifacts" / job.id).exists())

def test_cancelled_job_does_not_render(self):
    job = self.service.create(self.source, self.config)
    cancelled = self.service.cancel(job.id)
    self.assertEqual(cancelled.stage, "cancelled")
    self.assertEqual(self.service.run(job.id).stage, "cancelled")
    self.assertFalse((self.root / "artifacts" / job.id).exists())

def test_retry_creates_new_attempt_and_keeps_original(self):
    failed = self.service.run(self.service.create(self.source, self.config).id)
    retried = self.service.retry(failed.id)
    self.assertNotEqual(retried.id, failed.id)
    self.assertEqual(retried.parent_job_id, failed.id)
    self.assertEqual(retried.attempt, failed.attempt + 1)
    self.assertEqual(self.service.get(failed.id).stage, "failed")

def test_store_recovers_jobs_after_new_service_instance(self):
    created = self.service.create(self.source, self.config)
    reopened = ExportJobStore(self.root)
    self.assertEqual(reopened.get(created.id).model_dump(mode="json"), created.model_dump(mode="json"))

def test_quality_layer_change_is_rejected_when_filter_was_not_applied(self):
    changed = self.config.model_copy(update={"quality_layers": ["exploratory"]})
    failed = self.service.run(self.service.create(self.source, changed).id)
    self.assertEqual(failed.stage, "failed")
    self.assertEqual(failed.error_code, "export_scope_change_rejected")
```

The changed-fingerprint assertion is:

```py
self.assertEqual(job.stage, "failed")
self.assertEqual(job.error_code, "source_evidence_changed")
self.assertEqual(list(self.artifact_dir.iterdir()), [])
```

- [ ] **Step 2: Run and verify RED**

Run: `python -m unittest tests.test_export_service -v`

Expected: FAIL because `service_exports` does not exist.

- [ ] **Step 3: Implement atomic persistent storage**

Store one metadata JSON per job under `.test-space/exports/jobs/<job-id>.json` and artifacts under `.test-space/exports/artifacts/<job-id>/`. Write JSON to `<job-id>.json.tmp`, flush/close it, then `Path.replace()` the final file. Artifact filenames are fixed by format: `research-export.md`, `research-export.csv`, and `research-export.pdf`; never interpolate the research name into a filesystem path.

- [ ] **Step 4: Implement the lifecycle**

Transitions are:

```text
queued → validating → querying → rendering → ready
queued|validating|querying|rendering → cancelled
validating|querying|rendering → failed
failed|cancelled → retry creates a new queued job
```

At `validating`, reject missing snapshot, no last successful query, widened fields, changed quality selection when filtering was not applied, or unsupported formats. At `querying`, rerun only the stored registered request. Compare the returned evidence ID and fingerprint to the source; mismatch becomes `source_evidence_changed` and no artifact is written. Check cancellation before and after every stage.

- [ ] **Step 5: Run focused and full backend tests**

Run:

```text
python -m unittest tests.test_export_service -v
python -m unittest discover -s tests -v
```

Expected: all exit 0.

- [ ] **Step 6: Commit**

```text
git add backend/export_store.py backend/service_exports.py backend/tests/test_export_service.py
git commit -m "feat(EXP-001): 实现可恢复导出任务"
```

### Task 4: Expose controlled FastAPI export endpoints

**Files:**
- Create: `backend/routers/exports.py`
- Create: `backend/tests/test_export_api.py`
- Modify: `backend/app.py`
- Modify: `backend/config.py`

**Interfaces:**
- Consumes: `ExportJobService` from Task 3.
- Produces: REST endpoints under `/api/exports`.

- [ ] **Step 1: Write failing API tests**

Use `fastapi.testclient.TestClient` with dependency override and verify:

```text
POST /api/exports                 → 202 queued job
GET  /api/exports                 → 200 job list without artifact bytes
GET  /api/exports/{id}            → 200 job or 404
POST /api/exports/{id}/cancel     → 200 cancelled or 409 terminal
POST /api/exports/{id}/retry      → 202 new attempt or 409 non-retryable
GET  /api/exports/{id}/artifacts/{format} → correct media type or 409 not ready
```

Also assert unknown formats and malformed IDs never reveal filesystem paths or Python tracebacks.

- [ ] **Step 2: Run and verify RED**

Run: `python -m unittest tests.test_export_api -v`

Expected: FAIL because `routers.exports` does not exist.

- [ ] **Step 3: Implement routes and dependency injection**

Create a dedicated router with safe error envelopes:

```json
{"detail":{"code":"export_not_ready","message":"导出产物尚未生成，请稍后刷新任务状态。","correlation_id":"corr-018f0000"}}
```

Use `BackgroundTasks.add_task(service.run, job.id)` after returning the 202 response. `Settings.export_root` defaults to the repository `.test-space/exports` path and can be overridden by `EMPLOY26_EXPORT_ROOT` for tests/deployment. Register the router and inject one process-wide store/service in `create_app`.

- [ ] **Step 4: Run API, OpenAPI, and full backend tests**

Run:

```text
python -m unittest tests.test_export_api -v
python -m unittest discover -s tests -v
python -c "from app import create_app; assert '/api/exports' in create_app().openapi()['paths']"
```

Expected: all exit 0.

- [ ] **Step 5: Commit**

```text
git add backend/routers/exports.py backend/tests/test_export_api.py backend/app.py backend/config.py
git commit -m "feat(EXP-001): 开放受控导出任务接口"
```

### Task 5: Add the server-authoritative Next.js export gateway

**Files:**
- Create: `frontend/lib/export-request.ts`
- Create: `frontend/app/research-api/exports/route.ts`
- Create: `frontend/tests/export-request.test.ts`
- Modify: `frontend/next.config.mjs`

**Interfaces:**
- Consumes: `getResearch`, immutable snapshots, and `Research.lastSuccessfulQuery`.
- Produces: `buildExportSubmission(research, selection)` and `POST /research-api/exports`.

- [ ] **Step 1: Write failing authority and scope tests**

```ts
const research = makeResearchWithSnapshot({
  liveName: "已编辑的研究",
  snapshotName: "冻结快照",
  evidenceId: "evidence-1",
  dataFingerprint: "sha256:abc",
  qualityLayers: ["verified", "high-confidence"],
  qualityFilterApplied: false,
});

test("uses the immutable snapshot rather than client supplied research content", () => {
  const submission = buildExportSubmission(research, selection({ sourceSnapshotId: "snapshot-1" }));
  assert.equal(submission.source.research_name, "冻结快照中的研究名称");
  assert.equal(submission.source.interpretation, "冻结快照中的人工研判");
});

test("rejects a source without a successful registered query", () => {
  const noQuery = structuredClone(research);
  noQuery.snapshots[0].research.lastSuccessfulQuery = null;
  assert.throws(() => buildExportSubmission(noQuery, selection()), /尚无成功查询/);
});

test("rejects quality tiers that differ from a query whose quality filter was not applied", () => {
  assert.throws(
    () => buildExportSubmission(research, selection({ qualityLayers: ["exploratory"] })),
    /质量层不能在导出时改变/,
  );
});

test("keeps current research and snapshot identifiers in the source package", () => {
  const submission = buildExportSubmission(research, selection());
  assert.equal(submission.source.research_id, research.id);
  assert.equal(submission.source.snapshot_id, "snapshot-1");
  assert.equal(submission.source.expected_evidence_id, "evidence-1");
});
```

`makeResearchWithSnapshot` returns a complete `Research` fixture and `selection` returns all required formats/content blocks with optional overrides; both helpers live in this test file so the test has no production-only fixture dependency.

- [ ] **Step 2: Run and verify RED**

Run: `node --experimental-strip-types --test tests/export-request.test.ts`

Expected: FAIL because `lib/export-request.ts` does not exist.

- [ ] **Step 3: Implement submission normalization**

`buildExportSubmission` accepts only IDs and selection from the browser, resolves the full source from the server-loaded research, copies the snapshot’s frozen query reference, and rejects a request that tries to add filters, platforms, date ranges, variables, content fields, or quality layers outside the source. The browser never supplies interpretation, evidence, versions, or query IDs as authority.

- [ ] **Step 4: Implement the gateway**

`POST /research-api/exports` reads `{ sourceResearchId, sourceSnapshotId, formats, contentBlocks, fields, qualityLayers }`, resolves the source, and sends the normalized body to `${DASHBOARD_API_ORIGIN}/api/exports`. Return the backend status and JSON error without exposing the configured origin. If the backend is unreachable, return 503 with code `export_service_unavailable` and an actionable Chinese message. Keep artifact downloads and list/status calls under the existing same-origin `/api/exports` rewrite.

- [ ] **Step 5: Run focused, type, lint, and build checks**

Run:

```text
node --experimental-strip-types --test tests/export-request.test.ts
node node_modules/typescript/bin/tsc --noEmit
node node_modules/eslint/bin/eslint.js .
npm.cmd run build -- --webpack
```

Expected: all exit 0.

- [ ] **Step 6: Commit**

```text
git add frontend/lib/export-request.ts frontend/app/research-api/exports/route.ts frontend/tests/export-request.test.ts frontend/next.config.mjs
git commit -m "feat(EXP-001): 校验导出来源研究与快照"
```

### Task 6: Turn the export preview into an accessible export center

**Files:**
- Modify: `frontend/components/export-configurator.tsx`
- Modify: `frontend/app/exports/page.tsx`
- Modify: `frontend/app/globals.css`

**Interfaces:**
- Consumes: `GET /research-api/research`, `POST /research-api/exports`, `GET /api/exports`, cancel/retry endpoints, and artifact URLs.
- Produces: source selection, immutable-snapshot selection, truthful preview, task list, stage announcements, and downloads.

- [ ] **Step 1: Capture the failing browser contract**

With a local fake export service or route fixture, record that the current page has no enabled “创建导出任务” action and no source selector. The automated browser assertion must fail on:

```text
getByRole('combobox', { name: '来源研究' })
getByRole('button', { name: '创建导出任务' }).isEnabled()
```

- [ ] **Step 2: Implement the minimal complete UI**

Provide:

- source research and required snapshot selectors;
- Markdown, CSV, and PDF choices only;
- content blocks, fields, inherited quality layers, actual query point count, and an explicitly labeled size estimate;
- a primary “创建导出任务” action enabled only after valid source/snapshot selection;
- task stages in Chinese without invented percentages;
- cancel for active jobs, retry for failed/cancelled jobs, and download links only for ready artifacts;
- source research, source snapshot, evidence ID, data fingerprint, versions, created time, attempt, correlation ID, and limitations in task details;
- `role="status"` for non-error stage changes and `role="alert"` for safe failures;
- no claim that unavailable data/model versions are present.

- [ ] **Step 3: Implement responsive and reduced-motion styles**

Desktop uses the existing flat two-column work surface; tablet stacks configuration over task list; mobile shows summary, selectors, task stage, and downloads without full editing density. Maintain 44×44px controls, 8px spacing, visible focus, no ordinary card shadow, and no motion beyond short opacity/transform state feedback disabled by reduced motion.

- [ ] **Step 4: Run browser checks**

Verify source/snapshot selection, create, queued→ready, cancel, failed→retry, Markdown/CSV/PDF downloads, keyboard path, console, 200% zoom, reduced motion, and 360/390/768/1024/1280/1440 widths. A downloaded Markdown and CSV from the same job must show the same evidence ID, fingerprint, snapshot ID, metric values, and limitations; render the PDF and visually confirm Chinese text, page breaks, headers/footers, tables, and no clipping.

- [ ] **Step 5: Run full local regression**

Run:

```text
python -m unittest discover -s tests -v
node --experimental-strip-types --test tests/*.test.ts
node node_modules/typescript/bin/tsc --noEmit
node node_modules/eslint/bin/eslint.js .
npm.cmd run build -- --webpack
git diff --check
```

Expected: all exit 0 with no application warnings.

- [ ] **Step 6: Commit**

```text
git add frontend/components/export-configurator.tsx frontend/app/exports/page.tsx frontend/app/globals.css
git commit -m "feat(EXP-001): 完成快照导出中心交互"
```

### Task 7: Deploy the isolated stage and close traceability records

**Files:**
- Create: `docs/verification/2026-08-11_PHASE-06-EXPORT-JOBS.md`
- Create: `docs/v0.3/04-开发记录/2026-08-11_快照与导出任务实施记录_v0.3.md`
- Modify: `docs/CHANGELOG.md`
- Modify: `docs/README.md`
- Modify: `docs/v0.3/00-项目治理/2026-08-08_方案决策索引_v0.3.md`
- Modify: `docs/v0.3/04-开发记录/2026-08-08_研究工作台实施计划_v0.3.md`
- Modify: `docs/v0.3/04-开发记录/2026-08-11_当前进度与后续任务交付说明_v0.3.md`

**Interfaces:**
- Consumes: all Task 1–6 commits and fresh local/server verification output.
- Produces: a server test deployment and auditable development/change/verification/commit mapping.

- [ ] **Step 1: Verify the target before any mutation**

Through the approved SSH jump, read the isolated server worktree branch, HEAD, `git status`, running 8010/8765 command lines, port ownership, runtime versions, free disk, `.test-space` ownership, and current `DASHBOARD_API_ORIGIN`. Stop if the worktree is dirty, a port belongs to an unknown process, or the target is not `D:\PythonProjects\EmployDashboard-research-workbench-v0.3`.

- [ ] **Step 2: Transfer and fast-forward only the isolated branch**

Create a new complete Git bundle from the verified local HEAD, copy it to a new explicitly named server staging path, fetch the feature branch, and fast-forward the isolated test worktree only. Do not merge to the formal default branch, replace port 8000, or modify `D:\PythonProjects\Employ26`.

- [ ] **Step 3: Run server verification before restart**

Run backend unit tests, TypeScript, ESLint, and `set DASHBOARD_API_ORIGIN=http://127.0.0.1:8010 && npm.cmd run build -- --webpack`. Verify export root is inside the isolated worktree’s `.test-space`, database read-only flags remain on, and `/api/exports` appears in OpenAPI.

- [ ] **Step 4: Restart only owned test processes**

Record PID and command line, stop only the existing stage-5 8010/8765 processes after ownership matches, start the new isolated backend/frontend with hidden windows and dedicated logs, and verify health, registry v2, export endpoints, and `/exports` HTTP 200. Preserve the existing 8000 process.

- [ ] **Step 5: Execute server artifact and browser acceptance**

Create one real snapshot-based job with all three formats; verify stage persistence across a service restart; compare Markdown/CSV evidence; render PDF; run the three heterogeneous research scenarios and the complete Task 6 browser matrix through a protected test URL or SSH tunnel. Record measured cold/warm timings with environment context and no performance promise.

- [ ] **Step 6: Write all four records with exact evidence**

The verification record lists commands, exit codes, test counts, routes, viewport results, artifact hashes, server branch/HEAD, process/port boundaries, database read-only flags, actual limitations, and any unexecuted check. The development record describes implementation decisions and safety boundaries. The changelog describes user-visible behavior. The decision index and implementation plan map every commit hash to EXP-001 and the validation evidence.

- [ ] **Step 7: Run documentation and repository checks**

Run `git diff --check`, Markdown relative-link validation, conflict-marker scan, credential/private-key pattern scan, `git fsck --no-progress`, and a clean status check. Do not write an unexecuted test as passed.

- [ ] **Step 8: Commit**

```text
git add docs/verification/2026-08-11_PHASE-06-EXPORT-JOBS.md docs/v0.3/04-开发记录/2026-08-11_快照与导出任务实施记录_v0.3.md docs/CHANGELOG.md docs/README.md docs/v0.3/00-项目治理/2026-08-08_方案决策索引_v0.3.md docs/v0.3/04-开发记录/2026-08-08_研究工作台实施计划_v0.3.md docs/v0.3/04-开发记录/2026-08-11_当前进度与后续任务交付说明_v0.3.md
git commit -m "docs(EXP-001): 回填阶段六验证与提交映射"
```

## Plan self-review

- Spec coverage: Research/snapshot/source linkage, immutable evidence, content/format selection, no silent scope expansion, task stages, cancellation/retry, version/limitation traceability, PDF/CSV consistency, and server/browser validation all map to Tasks 1–7.
- Intentional phase boundary: authentication/download authorization, production database-backed job persistence, data-refresh version creation, complete-month registration, complete 21-city aggregation, and real NLP quality-tier filtering remain separate approved phases because this plan must not perform database writes or misrepresent missing source facts.
- Completeness scan: every code-writing step names concrete types, functions, assertions, commands, and expected failures; no implementation step is intentionally left blank.
- Type consistency: `ResearchQueryReference`, `ExportSource`, `ExportConfig`, `ExportJob`, and the three format literals keep the same names across backend, gateway, UI, and tests.
