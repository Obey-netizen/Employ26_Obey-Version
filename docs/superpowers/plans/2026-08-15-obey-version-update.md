# Employ26 Obey Version Update Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (- [ ]) syntax for tracking.

**Goal:** Deliver the confirmed Employ26 iteration as a server-authoritative data center: eight registered analysis areas return real, versioned results; successful results become frozen research blocks; PDF, Word, Excel, CSV, and ZIP exports are genuinely generated and verified.

**Architecture:** FastAPI is the only authority for registered capability resolution, parameter-bound read-only query execution, data versions, bounded caches, and exports. A shared public query contract gives every dashboard one safe result shape. Next.js owns display/query lifecycle, URL restoration, accessibility, and research test-space metadata; it never receives SQL, physical source names, cache details, fingerprints, or internal version IDs.

**Tech Stack:** Next.js 16.2.9, React 19.2.4, TypeScript 5, SWR 2.4.2, Recharts 3.9.0, FastAPI, Pydantic, Python 3.13, Python unittest, Node built-in test runner, existing PostgreSQL read-only analysis copy, and existing CSS tokens. Add document libraries only after Task 0 proves the current runtime cannot create the required native format.

## Global Constraints

- This plan does not authorize business-code edits, deployment, push/merge, production writes, database DDL/DML/indexes/materialized-view refreshes, restarts, Redis/new ports, or service configuration changes. Obtain explicit user approval before execution.
- The attached requirements document provides product scope and acceptance criteria; it is not authorization to operate production systems.
- A recruitment-information record is never described as a vacancy, recruitment headcount, or employment headcount.
- Database access remains read-only. Users cannot submit arbitrary SQL; source objects, columns, grouping, and sorting are immutable registry entries, and values are parameter-bound.
- A UI control appears only after the Task 0 matrix proves a real source, adequate coverage, and a safe registered route. Otherwise it is hidden, never simulated.
- Cache keys include data version, query-structure version, normalized applied conditions, pagination, ordering, and result shape. Errors, invalid requests, permission errors, and corrupt artifacts are never cached.
- Normal user views never reveal SQL, table/view names, adapters, result fingerprints, cache details, internal data versions, or long quality panels. Preserve only needed hidden metadata server-side.
- Keep the light-only Humanist Digital Research Studio direction: local/system fonts, no ordinary-card shadows, no GSAP, no decorative animation, and no color-only status encoding.
- Each task follows RED → verify RED → minimum GREEN → verify GREEN → regression → one-theme commit. Never claim an unexecuted test passes.
- Every affected UI task verifies keyboard completion, visible focus, 44×44px controls, 8px adjacent-target spacing, prefers-reduced-motion, 200% zoom, and 360/390/768/1024/1280/1440px viewports.
- The earlier export-only proposal is reconciled in Task 0; this plan governs the full confirmed iteration.

---

## File Structure

| Unit | Responsibility | Primary files |
|---|---|---|
| Capability evidence | Prove requested fields and controls using formal read-only evidence | docs/verification/2026-08-15-obey-capability-matrix.md; deploy/windows/tests/ |
| Query foundation | Contracts, time/filter canonicalization, registry, cache, concurrency, deadlines | backend/query_*.py; backend/config.py; backend/db.py; backend/app.py |
| Data center | Routes/services, browser state, accessible charts/tables/map | backend/routers/; backend/service_*.py; frontend/components/data-center/; frontend/lib/data-center/ |
| Research blocks | Frozen successful results, ordering, revisions, versions, archive/restore | frontend/lib/research*.ts; frontend/app/research-api/; frontend/components/research-*.tsx |
| Export | Sources, renderers, jobs, downloads, expiry | backend/export_*.py; backend/routers/exports.py; backend/schemas/exports.py; frontend/app/exports/ |
| Verification | Unit/API/component/E2E/artifact/load/security evidence | backend/tests/; frontend/tests/; docs/verification/ |

Command convention: run backend checks from backend/ with python -m unittest … -v. Run frontend pure tests from frontend/ with node --experimental-strip-types --test …. Task 1 adds the exact pinned UI/browser test command. Run static checks with node node_modules/typescript/bin/tsc --noEmit and node node_modules/eslint/bin/eslint.js ..

## Gates

1. **Capability gate:** Task 0 marks every requested item implement, hide, or requires-separate-authorization.
2. **Foundation gate:** Dashboard migration begins only after contracts, periods, registry, cache, and error cases pass.
3. **Freeze gate:** Only a completed successful result can create a research block or export source.
4. **Artifact gate:** A format is not advertised until generated, parsed, and opened by the applicable reader.
5. **Production gate:** Redis, process/pool changes, indexes, materialized views, configuration, and deployment require measured evidence and separate user authorization.

---

### Task 0: Create the formal read-only capability matrix and reconcile prior export work

**Files:**

- Create: docs/verification/2026-08-15-obey-capability-matrix.md
- Create: docs/verification/2026-08-15-obey-baseline-audit.md
- Create: deploy/windows/tests/test_obey_capability_matrix.py
- Modify: docs/CHANGELOG.md
- Modify: docs/superpowers/plans/2026-08-11-research-export-jobs.md only with a supersession link.

**Interfaces:**

- Consumes: read-only source metadata/query evidence, current routers/services, export capability, cache/process/pool configuration, and all eight board definitions.
- Produces: one row per control: area, control, source, field_or_view, date_coverage, filterable, groupable, exportable, city_coverage, coverage_evidence, route, decision, evidence_path. decision is exactly implement, hide, or requires-separate-authorization.

- [ ] **Step 1: Write the failing matrix-completeness test**

~~~py
REQUIRED_AREAS = {"招聘数据", "职业匹配", "技能需求", "专业需求", "标注分析", "趋势变化", "数据明细", "数据字典"}

def test_matrix_covers_all_areas_and_has_evidence() -> None:
    rows = load_capability_matrix()
    assert {row["area"] for row in rows} == REQUIRED_AREAS
    assert all(row["decision"] in {"implement", "hide", "requires-separate-authorization"} for row in rows)
    assert all(row["evidence_path"] for row in rows)
~~~

- [ ] **Step 2: Verify RED**

Run: python -m unittest deploy.windows.tests.test_obey_capability_matrix -v

Expected: FAIL because the matrix does not exist.

- [ ] **Step 3: Collect read-only evidence and write the matrix**

For every requested metric/filter/group/sort/detail/map/export field, record actual source, coverage/null count, min/max usable date, complete 21-city proof, parameter-safe behavior, and export support. Record process count, pool settings, cache topology, data-publication signal, export libraries, and artifact location. Mark unproven controls hide; mark Redis/index/materialized-view/DDL/deployment settings requires-separate-authorization.

- [ ] **Step 4: Enforce audit-document truth**

Write timestamp, environment, redacted command/result summary, and no credentials. Extend the test to reject duplicate (area, control), blank evidence, and an implement row without a real source and route.

- [ ] **Step 5: Run checks**

    python -m unittest deploy.windows.tests.test_obey_capability_matrix -v
    python -m unittest discover -s backend/tests -v

Expected: the report contains only factual evidence and all existing backend regressions pass.

- [ ] **Step 6: Commit**

    git add docs/verification/2026-08-15-obey-capability-matrix.md docs/verification/2026-08-15-obey-baseline-audit.md deploy/windows/tests/test_obey_capability_matrix.py docs/CHANGELOG.md docs/superpowers/plans/2026-08-11-research-export-jobs.md
    git commit -m "docs(OBEY-000): 固化正式能力矩阵与实施边界"

### Task 1: Establish test tooling and the canonical public dashboard-query contract

**Files:**

- Create: backend/query_contracts.py; backend/tests/test_query_contracts.py
- Create: frontend/lib/data-center/query-state.ts; frontend/tests/query-state.test.ts
- Modify: frontend/package.json; frontend/lib/api.ts

**Interfaces:** Produce DashboardQueryRequest, DashboardQueryResult, AppliedFilter, CanonicalPeriod, QueryError. The request contains only board_id, metric_id, period, filters, group_by, sort, page, page_size, chart_selection; never SQL, physical source, cache key, fingerprint, or internal version.

- [ ] **Step 1: Write failing backend and UI-state tests**

~~~py
def test_public_request_rejects_sql_and_unregistered_sort(self) -> None:
    with self.assertRaises(ValidationError):
        DashboardQueryRequest(board_id="jobs", metric_id="record_count", sort="value; drop table x")
~~~

~~~ts
test("new request wins and failure keeps prior success", () => {
  const prior = { requestId: "a", status: "success", result: { rows: [{ label: "深圳市", value: 1 }] } };
  assert.equal(reduceQueryState(prior, { type: "request-failed", requestId: "b", message: "网络中断" }).result?.rows[0].label, "深圳市");
  assert.equal(reduceQueryState(prior, { type: "request-succeeded", requestId: "old", result: { rows: [] } }).result?.rows[0].label, "深圳市");
});
~~~

- [ ] **Step 2: Verify RED**

    python -m unittest tests.test_query_contracts -v
    node --experimental-strip-types --test tests/query-state.test.ts

Expected: both fail because the modules do not exist.

- [ ] **Step 3: Implement contracts, reducer, and pinned UI test script**

Use Pydantic literals/validators and TypeScript discriminated unions. Result returns public labels/values, applied period/filters, pagination, data-updated time, chart/table data, and safe correlation ID. Error codes are invalid_request, unsupported_capability, no_results, busy, timeout, query_failed. Add a pinned component/browser runner and npm run test:ui script in this task; use it in every later UI task.

- [ ] **Step 4: Verify GREEN and commit**

    python -m unittest tests.test_query_contracts -v
    node --experimental-strip-types --test tests/query-state.test.ts
    node node_modules/typescript/bin/tsc --noEmit
    node node_modules/eslint/bin/eslint.js .
    git add backend/query_contracts.py backend/tests/test_query_contracts.py frontend/lib/data-center/query-state.ts frontend/tests/query-state.test.ts frontend/lib/api.ts frontend/package.json
    git commit -m "feat(OBEY-001): 定义统一查询公共契约"

### Task 2: Implement canonical time periods, comparisons, and URL-safe state

**Files:**

- Create: backend/query_periods.py; backend/tests/test_query_periods.py
- Create: frontend/lib/data-center/url-state.ts; frontend/tests/url-state.test.ts
- Modify: frontend/lib/api.ts

**Interfaces:** resolve_period(kind, anchor, start, end) returns CanonicalPeriod. URL state contains only legal board/period/non-sensitive filters/sort/page/chart selection.

- [ ] **Step 1: Write failing boundary tests**

~~~py
def test_natural_periods_and_zero_baseline_are_deterministic(self) -> None:
    self.assertEqual(resolve_period("half-year", "2025-H2").dates, (date(2025, 7, 1), date(2025, 12, 31)))
    self.assertEqual(resolve_period("quarter", "2024-Q1").dates, (date(2024, 1, 1), date(2024, 3, 31)))
    self.assertIsNone(calculate_change_rate(current=8, comparison=0))
~~~

~~~ts
test("invalid and sensitive parameters never survive URL parsing", () => {
  const state = parseDataCenterUrl("?board=jobs&sort=unknown&sql=select+1&fingerprint=x");
  assert.equal(state.boardId, "jobs");
  assert.equal(toDataCenterUrl(state).includes("fingerprint"), false);
});
~~~

- [ ] **Step 2: Verify RED**

    python -m unittest tests.test_query_periods -v
    node --experimental-strip-types --test tests/url-state.test.ts

- [ ] **Step 3: Implement and verify GREEN**

Implement inclusive natural year/H1/H2/Q1–Q4/month/custom ranges; reject invalid/reversed ranges; require continuity for multi-period trends; use explicit comparison for discontinuous periods; display 无法计算变化率 for zero/missing baseline. Canonicalize multi-select values in registry order.

    python -m unittest tests.test_query_periods -v
    node --experimental-strip-types --test tests/url-state.test.ts
    python -m unittest discover -s tests -v
    node node_modules/typescript/bin/tsc --noEmit

- [ ] **Step 4: Commit**

    git add backend/query_periods.py backend/tests/test_query_periods.py frontend/lib/data-center/url-state.ts frontend/tests/url-state.test.ts frontend/lib/api.ts
    git commit -m "feat(OBEY-002): 统一时间周期与可恢复URL状态"

### Task 3: Build the audited capability registry and parameter-bound query executor

**Files:**

- Create: backend/query_registry.py; backend/query_execution.py
- Create: backend/tests/test_query_registry.py; backend/tests/test_query_execution.py
- Modify: backend/research_registry.py; backend/schemas/research.py; backend/routers/research.py; backend/db.py; backend/app.py; frontend/lib/api.ts

**Interfaces:** resolve_plan(DashboardQueryRequest) returns QueryPlan; QueryPlan is server-only and contains audited source resolution. execute_dashboard_query(plan, request) returns DashboardQueryResult.

- [ ] **Step 1: Write failing allowlist and binding tests**

~~~py
def test_unverified_fields_fail_before_sql_and_public_payload_hides_sources(self) -> None:
    with self.assertRaises(UnsupportedCapability):
        resolve_plan(make_request(board_id="jobs", filters={"company_name": ["A"]}))
    self.assertNotIn("source_view", json.dumps(public_capability_payload("jobs"), ensure_ascii=False))

def test_filter_values_are_bound_not_interpolated(self) -> None:
    execute_dashboard_query(self.plan, make_request(filters={"city": ["440300' OR 1=1--"]}))
    self.assertIn("cities", self.fake_db.last_params)
    self.assertNotIn("440300", self.fake_db.last_sql)
~~~

- [ ] **Step 2: Verify RED**

    python -m unittest tests.test_query_registry tests.test_query_execution -v

- [ ] **Step 3: Implement exact registry rules**

Encode only Task 0 implement controls. Each board contains public labels/help/options plus allowed metric/filter/group/sort/chart/table/export forms. Physical object/column/sort resolution exists only in immutable QueryPlan. Convert the existing research registry to share these primitives without breaking registered v0.3 research requests. Apply connection-acquisition, statement, and request deadlines; return safe correlation IDs.

- [ ] **Step 4: Verify GREEN and commit**

    python -m unittest tests.test_query_registry tests.test_query_execution tests.test_research_registry -v
    python -m unittest discover -s tests -v
    git add backend/query_registry.py backend/query_execution.py backend/tests/test_query_registry.py backend/tests/test_query_execution.py backend/research_registry.py backend/schemas/research.py backend/routers/research.py backend/db.py backend/app.py frontend/lib/api.ts
    git commit -m "feat(OBEY-003): 建立经核查的安全查询注册表"

### Task 4: Add data-versioned cache, coalescing, concurrency limits, and prewarming

**Files:**

- Create: backend/query_cache.py; backend/data_version.py
- Create: backend/tests/test_query_cache.py; backend/tests/test_data_version.py
- Modify: backend/cache.py; backend/config.py; backend/app.py

**Interfaces:** DataVersion(id, updated_at, status); get_or_compute(versioned_key, producer). Single process starts with max 512 aggregate entries / approximately 128MB and is calibrated only by evidence.

- [ ] **Step 1: Write failing version/coalescing tests**

~~~py
def test_same_key_coalesces_and_new_version_misses_old_value(self) -> None:
    producer = Mock(return_value={"value": 12})
    run_concurrently(lambda: self.cache.get_or_compute("v1:key", producer))
    self.assertEqual(producer.call_count, 1)
    self.assertIsNone(self.cache.get("v2:key"))

def test_failed_publication_preserves_last_good_namespace(self) -> None:
    self.versions.publish("v1")
    self.versions.fail_candidate("v2")
    self.assertEqual(self.versions.current().id, "v1")
~~~

- [ ] **Step 2: Verify RED**

    python -m unittest tests.test_query_cache tests.test_data_version -v

- [ ] **Step 3: Implement policy**

Use exact TTLs: capability/filter options 12h, aggregates 24h, details 5m, empty results 1m, export files 7d. Cache key includes data/query-structure version, normalized real filters, pagination/order/result shape; chart-only display selection does not. Limit interactive/export/prewarm work independently; on saturation return busy and preserve browser result. Publish a version only after audited completeness succeeds; failed update does not clear valid cache. Prewarm approved base queries after publication at low concurrency without blocking startup.

- [ ] **Step 4: Verify GREEN and commit**

    python -m unittest tests.test_query_cache tests.test_data_version -v
    python -m unittest discover -s tests -v
    git add backend/query_cache.py backend/data_version.py backend/tests/test_query_cache.py backend/tests/test_data_version.py backend/cache.py backend/config.py backend/app.py
    git commit -m "feat(OBEY-004): 实现数据版本缓存与并发保护"

### Task 5: Deliver the shared data-center shell and two research-home entry points

**Files:**

- Create: frontend/components/data-center/data-center-shell.tsx; query-panel.tsx; result-panel.tsx; data-table.tsx; analysis-block-picker.tsx
- Create: frontend/tests/data-center-shell.test.tsx
- Modify: frontend/app/page.tsx; frontend/app/data/page.tsx; frontend/components/data-observatory.tsx; frontend/lib/api.ts; frontend/app/globals.css

**Interfaces:** consumes public capabilities/results and URL/query state; produces accessible board selection, pending/apply lifecycle, result chart/table/text summary, and successful-result handoff for Task 9.

- [ ] **Step 1: Write failing interaction test**

~~~tsx
test("apply sends pending registered filters and retains prior table while loading", async () => {
  render(<DataCenterShell capabilities={jobsCapabilities} initialResult={successResult} />);
  await user.selectOptions(screen.getByLabelText("来源平台"), "前程无忧");
  await user.click(screen.getByRole("button", { name: "查询数据" }));
  expect(screen.getByText("深圳市")).toBeVisible();
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/api/data-center/query"), expect.objectContaining({ method: "POST" }));
});
~~~

- [ ] **Step 2: Verify RED, implement, and verify GREEN**

Landing has exactly two clear paths, 进入数据中心 and 查看研究库; maintenance is secondary. Show only public metric/unit, period, applied filters, update time, chart, text summary, and same-data table. Use shape-matched skeletons, actionable no-result/error/busy messages, explicit high-cost 查询数据, newest-request-wins, and failure retention.

    npm run test:ui -- data-center-shell.test.tsx
    node node_modules/typescript/bin/tsc --noEmit
    node node_modules/eslint/bin/eslint.js .

- [ ] **Step 3: Commit**

    git add frontend/components/data-center frontend/tests/data-center-shell.test.tsx frontend/app/page.tsx frontend/app/data/page.tsx frontend/components/data-observatory.tsx frontend/lib/api.ts frontend/app/globals.css
    git commit -m "feat(OBEY-005): 构建统一数据中心与研究入口"

### Task 6: Implement hiring dashboard and verified Guangdong 21-city interaction

**Files:**

- Create: backend/routers/data_center.py; backend/service_data_center.py; backend/queries/data_center_sql.py; backend/schemas/data_center.py
- Create: backend/tests/test_hiring_dashboard.py
- Create: frontend/components/data-center/hiring-dashboard.tsx; frontend/components/data-center/guangdong-map.tsx; frontend/tests/hiring-dashboard.test.tsx
- Modify: backend/app.py; frontend/lib/api.ts

**Interfaces:** board_id=hiring returns audited KPIs, trend, platform composition, full 21-city distribution, ranking, chart/table rows, and city code/name selection.

- [ ] **Step 1: Write failing truth/equivalence tests**

~~~py
def test_all_21_cities_once_and_selected_city_is_bound(self) -> None:
    result = self.client.post("/api/data-center/query", json=hiring_city_request()).json()
    self.assertEqual({row["city_code"] for row in result["table_rows"]}, GUANGDONG_CITY_CODES)
    self.assertEqual(self.fake_db.last_params["cities"], ["440300"])
~~~

~~~tsx
test("map and city list drive one canonical selection", async () => {
  render(<HiringDashboard result={hiringResult} />);
  await user.click(screen.getByRole("button", { name: "深圳市" }));
  expect(screen.getByRole("status")).toHaveTextContent("已选择：深圳市");
});
~~~

- [ ] **Step 2: Verify RED, implement, and verify GREEN**

Register only Task 0-proven title/platform/city/industry/education/experience/period controls. Map and 21-city list are equal paths. Chart switching is instant only with existing returned rows; otherwise query. Charts provide non-color encoding, text summary, and same-data table; long categories use horizontal bars.

    python -m unittest tests.test_hiring_dashboard -v
    npm run test:ui -- hiring-dashboard.test.tsx
    python -m unittest discover -s tests -v

- [ ] **Step 3: Commit**

    git add backend/routers/data_center.py backend/service_data_center.py backend/queries/data_center_sql.py backend/schemas/data_center.py backend/tests/test_hiring_dashboard.py backend/app.py frontend/components/data-center/hiring-dashboard.tsx frontend/components/data-center/guangdong-map.tsx frontend/tests/hiring-dashboard.test.tsx frontend/lib/api.ts
    git commit -m "feat(OBEY-006): 交付招聘数据与广东21市联动"

### Task 7: Implement occupation, skills, major, annotations, and trends through the shared template

**Files:**

- Create: backend/tests/test_analytical_dashboards.py; frontend/components/data-center/analytical-dashboard.tsx; frontend/tests/analytical-dashboard.test.tsx
- Modify: backend/query_registry.py; backend/service_data_center.py; backend/queries/data_center_sql.py; frontend/components/data-center/data-center-shell.tsx

**Interfaces:** board IDs occupation, skills, major, annotations, trends produce board-specific public data through the Task 1 result contract.

- [ ] **Step 1: Write failing parametrized tests**

~~~py
CASES = {
  "occupation": {"required": {"匹配率", "职业大类"}},
  "skills": {"required": {"硬技能", "软技能"}},
  "major": {"required": {"专业需求"}},
  "annotations": {"required": {"标注状态"}},
  "trends": {"required": {"当前期", "对比期", "无法计算变化率"}},
}

def test_registered_boards_expose_only_public_capabilities(self) -> None:
    for board_id, expected in CASES.items():
        payload = public_capability_payload(board_id)
        self.assertTrue(expected["required"].issubset(labels(payload)))
        self.assertNotIn("source_view", repr(payload))
~~~

- [ ] **Step 2: Verify RED**

    python -m unittest tests.test_analytical_dashboards -v

- [ ] **Step 3: Implement boards as five isolated commits**

Each control must have Task 0 evidence and a test proving the supplied value is bound; rejected control proves no SQL executes. Occupation has distribution/match state; skills keep hard/soft distinct; major handles approved groupings; annotations show verified facts; trends uses canonical continuous periods and zero/missing-baseline wording. Reuse one state/template, never five query lifecycles.

    git commit -m "feat(OBEY-007A): 增加职业匹配专题仪表盘"
    git commit -m "feat(OBEY-007B): 增加技能需求专题仪表盘"
    git commit -m "feat(OBEY-007C): 增加专业需求专题仪表盘"
    git commit -m "feat(OBEY-007D): 增加标注分析专题仪表盘"
    git commit -m "feat(OBEY-007E): 增加趋势变化专题仪表盘"

- [ ] **Step 4: Verify full group**

    python -m unittest tests.test_analytical_dashboards -v
    npm run test:ui -- analytical-dashboard.test.tsx
    node node_modules/typescript/bin/tsc --noEmit

### Task 8: Implement server-paginated detail and public Chinese data dictionary

**Files:**

- Create: backend/tests/test_detail_query_contract.py; frontend/tests/detail-query.test.tsx
- Modify: backend/routers/detail.py; backend/service_detail.py; backend/queries/detail_sql.py; backend/schemas/detail.py
- Modify: frontend/components/detail-filter-bar.tsx; detail-table.tsx; detail-row-drawer.tsx; dictionary-metrics.tsx; dictionary-tables.tsx; frontend/app/detail/page.tsx; frontend/app/dictionary/page.tsx

**Interfaces:** detail accepts audited filters/sort and page sizes 20/50/100; dictionary returns Chinese name, simple description, type, unit, supported board/filter/group/export state, update time.

- [ ] **Step 1: Write failing paging/boundary tests**

~~~py
def test_page_sort_filter_are_server_bound(self) -> None:
    response = self.client.post("/api/detail/query", json={"page": 2, "page_size": 50, "sort": "publish_date_desc", "filters": {"city": ["440300"]}})
    self.assertEqual(response.json()["page"], 2)
    self.assertEqual(self.fake_db.last_params["limit"], 50)
    self.assertEqual(self.fake_db.last_params["offset"], 50)
~~~

~~~tsx
test("dictionary never exposes physical database metadata", () => {
  render(<DictionaryTables payload={dictionaryPayload} />);
  expect(screen.queryByText(/public\.mv_|SELECT|database_column/i)).toBeNull();
});
~~~

- [ ] **Step 2: Verify RED, implement, and verify GREEN**

Only Task 0-proven title/company/platform/city/industry/occupation/education/experience/date/match/skill/major/annotation fields appear. Company/salary remain hidden without positive safety/coverage evidence. URL refresh/back/forward restores legal state; invalid parameters are safely ignored and explained.

    python -m unittest tests.test_detail_query_contract -v
    npm run test:ui -- detail-query.test.tsx
    python -m unittest discover -s tests -v

- [ ] **Step 3: Commit**

    git add backend/routers/detail.py backend/service_detail.py backend/queries/detail_sql.py backend/schemas/detail.py backend/tests/test_detail_query_contract.py frontend/components/detail-filter-bar.tsx frontend/components/detail-table.tsx frontend/components/detail-row-drawer.tsx frontend/components/dictionary-metrics.tsx frontend/components/dictionary-tables.tsx frontend/app/detail/page.tsx frontend/app/dictionary/page.tsx frontend/tests/detail-query.test.tsx
    git commit -m "feat(OBEY-008): 实现明细查询与中文数据字典"

### Task 9: Freeze completed queries as revision-safe analysis blocks

**Files:**

- Create: frontend/lib/analysis-block.ts; frontend/lib/analysis-block-store.ts; frontend/tests/analysis-block.test.ts
- Create: frontend/app/research-api/research/[id]/blocks/route.ts; frontend/app/research-api/research/[id]/blocks/[blockId]/route.ts
- Modify: frontend/lib/research.ts; frontend/lib/research-store.ts; frontend/components/analysis-block-picker.tsx; frontend/components/research-workspace.tsx; frontend/components/research-library.tsx

**Interfaces:** AnalysisBlock contains id, kind, title, userNote, queryReference, tableReference, createdAt, revision, versions. It freezes canonical conditions, completed result/data version, selected chart/table data, and visible title/description.

- [ ] **Step 1: Write failing freeze/conflict tests**

~~~ts
test("only successful results create immutable blocks", () => {
  assert.throws(() => createAnalysisBlock({ status: "loading" } as QueryState), /successful query/);
  const block = createAnalysisBlock(successState);
  successState.result.tableRows[0].value = 999;
  assert.equal(block.tableReference.rows[0].value, 12);
});

test("revision conflict preserves unsaved note", async () => {
  const outcome = await patchBlock({ revision: 3, userNote: "keep this" }, serverAtRevision4);
  assert.equal(outcome.code, "revision_conflict");
  assert.equal(outcome.recoverableInput.userNote, "keep this");
});
~~~

- [ ] **Step 2: Verify RED, implement, and verify GREEN**

Picker permits chart+table, table-only, or current-vs-comparison only after success. User confirms selected content, period, filters, title, target/new research; adding does not force navigation. Persist test-space blocks with monotonic revision. Support accessible drag plus move-up/down, notes, removal, archive/restore, history. 重新查询最新数据 keeps old result; success offers default 保留旧版本并新增版本 or 替换当前版本; failure changes nothing.

    node --experimental-strip-types --test tests/analysis-block.test.ts
    node node_modules/typescript/bin/tsc --noEmit
    node node_modules/eslint/bin/eslint.js .

- [ ] **Step 3: Commit**

    git add frontend/lib/analysis-block.ts frontend/lib/analysis-block-store.ts frontend/tests/analysis-block.test.ts frontend/app/research-api/research/[id]/blocks/route.ts frontend/app/research-api/research/[id]/blocks/[blockId]/route.ts frontend/lib/research.ts frontend/lib/research-store.ts frontend/components/analysis-block-picker.tsx frontend/components/research-workspace.tsx frontend/components/research-library.tsx
    git commit -m "feat(OBEY-009): 将成功查询冻结为研究分析块"

### Task 10: Implement safe CSV export and server-side 500-row enforcement

**Files:**

- Create: backend/schemas/exports.py; backend/export_csv.py; backend/tests/test_export_csv.py
- Modify: backend/service_report.py; backend/routers/report.py; frontend/components/export-configurator.tsx; frontend/app/exports/page.tsx

**Interfaces:** immutable ExportSource, ExportJob; render_csv(source) returns bytes. A detail request with 501 or more estimated rows is rejected before file creation.

- [ ] **Step 1: Write failing CSV/security tests**

~~~py
def test_csv_has_bom_escapes_formulas_and_keeps_scope(self) -> None:
    artifact = render_csv(source_with_label("=2+2"))
    self.assertTrue(artifact.content.startswith(b"\xef\xbb\xbf"))
    self.assertIn("'=2+2", artifact.content.decode("utf-8-sig"))
    self.assertIn("440300", artifact.manifest["applied_filters"])

def test_detail_export_of_501_rows_is_rejected_by_server(self) -> None:
    self.assertEqual(create_detail_export(estimated_rows=501).code, "detail_export_row_limit")
~~~

- [ ] **Step 2: Verify RED, implement, and verify GREEN**

Use UTF-8 BOM, RFC 4180 commas/quotes, formula escaping for = + - @, one aggregate/detail table per file, and no prose header. Return the exact Chinese 500-row message. Never trust client row count; do not include SQL, paths, cache data, physical source, or fingerprint.

    python -m unittest tests.test_export_csv -v

- [ ] **Step 3: Commit**

    git add backend/schemas/exports.py backend/export_csv.py backend/tests/test_export_csv.py backend/service_report.py backend/routers/report.py frontend/components/export-configurator.tsx frontend/app/exports/page.tsx
    git commit -m "feat(OBEY-010): 生成安全CSV并限制明细导出"

### Task 11: Implement and open-verify Excel export

**Files:**

- Create: backend/export_xlsx.py; backend/tests/test_export_xlsx.py
- Modify: backend/schemas/exports.py; backend/service_report.py; frontend/components/export-configurator.tsx
- Create: docs/verification/2026-08-15-obey-xlsx-verification.md

**Interfaces:** .xlsx has 研究说明, 分析块索引, and one sanitized unique sheet per block; dates stay dates, counts numbers, ratios percentages, frozen headers, autofilter, no macros/external DB connection.

- [ ] **Step 1: Write failing workbook parse test**

~~~py
def test_workbook_has_required_sheets_and_typed_cells(self) -> None:
    workbook = openpyxl.load_workbook(BytesIO(render_xlsx(self.source)))
    self.assertEqual(workbook.sheetnames[:2], ["研究说明", "分析块索引"])
    self.assertIsInstance(workbook["分析块索引"]["C2"].value, int)
    self.assertTrue(workbook["分析块索引"].freeze_panes)
    self.assertEqual(workbook.vba_archive, None)
~~~

- [ ] **Step 2: Verify RED, implement, parse, and open**

Use selected audited workbook library. Standard charts may be native; map/complex heatmap uses labelled preview plus structured data. Parse and open output using available office reader; record sheets/types/rows/filter/formula-error scan.

    python -m unittest tests.test_export_xlsx -v

- [ ] **Step 3: Commit**

    git add backend/export_xlsx.py backend/tests/test_export_xlsx.py backend/schemas/exports.py backend/service_report.py frontend/components/export-configurator.tsx docs/verification/2026-08-15-obey-xlsx-verification.md
    git commit -m "feat(OBEY-011): 生成并校验研究Excel导出"

### Task 12: Implement and verify PDF, Word, and ZIP output

**Files:**

- Create: backend/export_pdf.py; backend/export_docx.py; backend/export_zip.py; backend/tests/test_export_documents.py
- Modify: backend/service_report.py; backend/schemas/exports.py
- Create: docs/verification/2026-08-15-obey-document-verification.md

**Interfaces:** PDF begins %PDF; DOCX opens as editable headings/text/tables; ZIP contains only readable Chinese filenames for selected artifacts/description.

- [ ] **Step 1: Write failing parse/sensitivity tests**

~~~py
def test_files_are_real_parseable_and_hide_internal_metadata(self) -> None:
    pdf, docx, archive = render_pdf(source), render_docx(source), render_zip(source)
    self.assertTrue(pdf.startswith(b"%PDF"))
    self.assertEqual(Document(BytesIO(docx)).paragraphs[0].text, source.research_name)
    with ZipFile(BytesIO(archive)) as zf:
        self.assertTrue(all(not name.startswith(("/", "..")) for name in zf.namelist()))
    self.assertNotIn("source_view", extract_text(pdf))
~~~

- [ ] **Step 2: Verify RED, implement, parse, and open**

PDF order is cover, research information, contents, blocks, research note, concise source/generation page. It is light, high-resolution/vector where possible, repeats long-table headers, and uses landscape when required. DOCX has editable title/body/table/header/footer/page number; charts may be high-resolution images. ZIP excludes temporary files/cache/log/config/server paths.

    python -m unittest tests.test_export_documents -v

- [ ] **Step 3: Commit**

    git add backend/export_pdf.py backend/export_docx.py backend/export_zip.py backend/tests/test_export_documents.py backend/service_report.py backend/schemas/exports.py docs/verification/2026-08-15-obey-document-verification.md
    git commit -m "feat(OBEY-012): 生成并校验PDF Word与ZIP导出"

### Task 13: Build export-center jobs, guarded download, cancellation, expiry, and retry

**Files:**

- Create: backend/export_jobs.py; backend/routers/exports.py; backend/tests/test_export_jobs.py
- Create: frontend/components/export-job-list.tsx; frontend/tests/export-job-list.test.tsx
- Modify: backend/app.py; frontend/app/exports/page.tsx; frontend/components/export-configurator.tsx

**Interfaces:** states queued, generating, completed, failed, cancelled, expired. Download validates job scope/status/expiry before exact artifact return from non-static server directory.

- [ ] **Step 1: Write failing lifecycle tests**

~~~py
def test_cancelled_has_no_download_and_expired_can_retry(self) -> None:
    job = self.jobs.create(self.source, self.config)
    self.jobs.cancel(job.id)
    self.assertRaises(ExportUnavailable, self.jobs.download, job.id)
    retry = self.jobs.retry(self.jobs.expire(job.id).id)
    self.assertEqual(retry.parent_job_id, job.id)
~~~

~~~tsx
test("unfinished task cannot display download", () => {
  render(<ExportJobList jobs={[{ stage: "generating", expiresAt: null }]} />);
  expect(screen.queryByRole("link", { name: "下载" })).toBeNull();
  expect(screen.getByText("正在生成")).toBeVisible();
});
~~~

- [ ] **Step 2: Verify RED, implement, and verify GREEN**

Creation rejects un-applied UI conditions or changed scope. Store sources/configs immutably, expose stage/progress/correlation ID, check cancellation between render phases, use random short-lived download authorization, expire after seven days, retry as a new job, and keep old frozen research exportable after later data updates.

    python -m unittest tests.test_export_jobs -v
    npm run test:ui -- export-job-list.test.tsx

- [ ] **Step 3: Commit**

    git add backend/export_jobs.py backend/routers/exports.py backend/tests/test_export_jobs.py backend/app.py frontend/components/export-job-list.tsx frontend/tests/export-job-list.test.tsx frontend/app/exports/page.tsx frontend/components/export-configurator.tsx
    git commit -m "feat(OBEY-013): 完成导出中心任务与安全下载"

### Task 14: Measure security/performance and prepare evidence-backed production decisions only

**Files:**

- Create: backend/tests/test_query_security.py
- Create: deploy/windows/tests/Invoke-ObeyLoadEvidence.ps1
- Create: docs/verification/2026-08-15-obey-performance-security.md
- Modify: docs/CHANGELOG.md; docs/verification/2026-08-15-obey-capability-matrix.md

**Interfaces:** a non-writing harness consumes separately approved staging/read-only target and produces redacted timing/security evidence plus explicit authorization needs.

- [ ] **Step 1: Write failing security test**

~~~py
def test_rejects_sql_sort_path_and_csv_payloads(self) -> None:
    for payload in SQL_AND_PATH_PAYLOADS:
        self.assertIn(self.client.post("/api/data-center/query", json=payload).status_code, {400, 422})
    self.assertEqual(self.client.get("/api/exports/../../secret").status_code, 404)
~~~

- [ ] **Step 2: Verify RED, implement safe harness, collect evidence**

The PowerShell command has no default target, rejects non-approved/non-HTTPS target, runs no write request, redacts headers, and writes timestamped evidence. Measure map/trend/detail, cold/hot cache, duplicate concurrency, all formats, cancellation, 500/501 boundary, long input, injection, guessed artifact path, and version rollover.

    python -m unittest tests.test_query_security -v
    powershell -NoProfile -File deploy/windows/tests/Invoke-ObeyLoadEvidence.ps1 -Target <approved-staging-or-read-only-target>

- [ ] **Step 3: Record real measurements and commit**

Record DB/serialization/cache-wait/response/export timings, rows, failures, capacity/eviction, and access results as facts. Create requires-separate-authorization items for recommended process/pool/Redis/index/materialized-view/config/restart changes; do not change them.

    python -m unittest discover -s tests -v
    git add backend/tests/test_query_security.py deploy/windows/tests/Invoke-ObeyLoadEvidence.ps1 docs/verification/2026-08-15-obey-performance-security.md docs/verification/2026-08-15-obey-capability-matrix.md docs/CHANGELOG.md
    git commit -m "test(OBEY-014): 固化性能安全与运维测量证据"

### Task 15: Run the three end-to-end acceptance scenarios and final quality gate

**Files:**

- Create: frontend/tests/e2e/obey-acceptance.spec.ts; backend/tests/test_obey_acceptance_contracts.py
- Create: docs/verification/2026-08-15-obey-final-acceptance.md
- Modify: docs/CHANGELOG.md

**Interfaces:** consumes Tasks 0–14 in approved test/staging environment; produces completion-definition evidence where unknown checks are explicitly not verified.

- [ ] **Step 1: Write failing E2E scenarios**

~~~ts
test("21-city hiring query links map/table and exports PDF plus Excel", async ({ page }) => {
  await page.goto("/data?board=hiring");
  await page.getByRole("button", { name: "查询数据" }).click();
  await page.getByRole("button", { name: "深圳市" }).click();
  await addSuccessfulResultToResearch(page);
  await expect(generateAndOpen(page, ["PDF", "Excel"])).resolves.toBeTruthy();
});

test("occupation and skills blocks retain old version and export Word plus ZIP", async ({ page }) => {
  await createTwoBlocksAndRequestLatestData(page);
  await page.getByRole("button", { name: "保留旧版本并新增版本" }).click();
  await expect(generateAndOpen(page, ["Word", "ZIP"])).resolves.toBeTruthy();
});

test("detail URL restores and 500-row CSV boundary is enforced", async ({ page }) => {
  await setDetailFiltersAndReload(page);
  await expect(page).toHaveURL(/page=/);
  await expect(exportDetailCsv(page, 500)).resolves.toBeTruthy();
  await expect(exportDetailCsv(page, 501)).rejects.toThrow("超过单次 500 条明细导出限制");
});
~~~

- [ ] **Step 2: Verify RED**

    npm run test:e2e -- frontend/tests/e2e/obey-acceptance.spec.ts
    python -m unittest tests.test_obey_acceptance_contracts -v

- [ ] **Step 3: Run complete acceptance**

Verify three scenarios; six viewports; 200% zoom; keyboard/reduced motion; long Chinese/large numerals; chart/table/map labels; loading/no-result/error; parse/open five formats; no technical leakage; injection/path safety; cache/version rollover; measured timing evidence. Associate screenshots/records with viewport, data state, application version.

- [ ] **Step 4: Commit factual evidence**

    python -m unittest discover -s tests -v
    node node_modules/typescript/bin/tsc --noEmit
    node node_modules/eslint/bin/eslint.js .
    npm run test:e2e -- frontend/tests/e2e/obey-acceptance.spec.ts
    git add frontend/tests/e2e/obey-acceptance.spec.ts backend/tests/test_obey_acceptance_contracts.py docs/verification/2026-08-15-obey-final-acceptance.md docs/CHANGELOG.md
    git commit -m "test(OBEY-015): 完成Obey版本端到端验收"

---

## Spec Coverage Self-Review

| Requirement | Task(s) |
|---|---|
| Data center, eight boards, research home/library paths | 0, 3, 5–8 |
| Year/half-year/quarter/month, comparisons, URL recovery | 2, 5, 7, 8 |
| Real registered queries, filters, tables, races/failures | 1, 3–8 |
| Guangdong 21-city map/linkage | 0, 6 |
| Numbers/charts/accessibility/responsiveness | 5–8, 15 |
| Frozen blocks, server research authority, history/conflicts | 9 |
| CSV/XLSX/PDF/DOCX/ZIP, limit, job center/expiry | 10–13 |
| Data version, cache/TTL/concurrency/prewarm | 4, 14 |
| Formal source audit, security/performance/artifact checks | 0, 11–12, 14–15 |
| Git/deployment/production boundaries | Global Constraints and Gates |

**Placeholder scan:** complete. Unknown real data capability is deliberately resolved only by Task 0 into implement, hide, or requires-separate-authorization; no task assumes an unverified field exists.

**Contract consistency:** dashboards use DashboardQueryRequest/DashboardQueryResult; research blocks freeze successful results; exporters consume immutable ExportSource data derived from a block/current successful detail query. Physical source resolution remains server-only in QueryPlan.

## Execution Handoff

Execution begins only after the user confirms this plan. Begin at Task 0 and stop at each gate requiring further authority. Recommended mode: **Subagent-Driven**—one implementer per task, then contract and test review before the following task. Alternative: **Inline Execution** using superpowers:executing-plans in gated batches. Neither mode authorizes deployment or production changes.



