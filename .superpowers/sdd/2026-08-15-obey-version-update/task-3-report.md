# Task 3 implementer report

Status: DONE

Task: Build the audited capability registry and parameter-bound query executor

Worktree: `C:\Users\AUS-Babe\Desktop\8.15 华南师范大学.monster\EmployDashboard-research-workbench-v0.3\obey-version-update`

Commits currently on branch for Task 3:

- `fc11514 feat(OBEY-003): 建立经核查的安全查询注册表`
- `796f11d feat(OBEY-003): 建立经核查的安全查询注册表`

## Summary

Task 3 is now complete within review scope. The reviewed fixes keep the browser/API boundary sanitized, preserve registered v0.3 research requests, restrict public capabilities to the audited Task 0 control set, verify request identity before SQL, use safer timeout handling, derive immutable per-combination registry entries from audited research controls, remove internal version/error leakage, correct pagination totals, and restore frontend workspace compatibility with a passing TypeScript check.

## Files changed for the review-fix round

- `backend/db.py`
- `backend/db_config.py`
- `backend/query_contracts.py`
- `backend/query_execution.py`
- `backend/query_registry.py`
- `backend/research_registry.py`
- `backend/routers/research.py`
- `backend/schemas/research.py`
- `backend/tests/test_db_config_safety.py`
- `backend/tests/test_query_execution.py`
- `backend/tests/test_query_registry.py`
- `backend/tests/test_research_registry.py`
- `frontend/components/research-workspace.tsx`
- `frontend/lib/api.ts`

Explicitly not touched:

- `frontend/next-env.d.ts`
- `docs/superpowers/plans/2026-08-15-obey-version-update.md`

## Review findings addressed

### Critical

1. Frontend workspace compatibility and `tsc`
   - Updated `frontend/lib/api.ts` to match the sanitized backend contract:
     - nullable `DashboardQueryResult.period`
     - nullable `DashboardQueryResult.data_updated_at`
     - audited `DashboardCapabilityPayload.capabilities[]` shape
     - removed `ResearchRegistryResponse.version`
   - Updated `frontend/components/research-workspace.tsx` to stop reading removed internal fields:
     - removed use of `source_view`
     - removed use of `data_fingerprint`
     - removed use of `adapter_version`
     - removed use of `data_version`
     - removed use of `source_columns`
     - removed use of `result.evidence.context`
   - Kept requested research context client-side via `lastQueryRequest.context` for display after query success.
   - Result: `node node_modules/typescript/bin/tsc --noEmit` now passes.

2. Task 0 audited controls only
   - `backend/query_registry.py` now exposes only the audited public combinations:
     - jobs: `jobs_records_by_month`, `jobs_records_by_platform`, `jobs_records_by_standard_city_top`
     - occupations: `occupations_matched_records_by_occupation`, `occupations_occupation_by_platform`
     - skills: `skills_records_by_hard_skill_top`, `skills_records_by_soft_dimension`, `skills_hard_skill_category_by_occupation`, `skills_hard_skill_category_by_standard_city`
     - major: `major_associations_by_major_name_top`, `major_associations_by_month`
     - trends: `trends_records_by_month`
   - Hidden boards return empty public capabilities.
   - Periods, filters, unsupported sorts, and unsupported charts are rejected at the registry boundary before SQL.
   - Map/chart/date-update/city-filter fiction is not exposed.

### Important

3. Request/plan identity before SQL
   - `validate_request_against_plan(plan, request)` now verifies `board_id`, `metric_id`, and `group_by`.
   - `execute_dashboard_query(plan, request)` calls that validation before building SQL.
   - Added regression coverage proving mismatched requests make zero SQL calls.

4. Timeout strategy
   - `backend/db_config.py` now supplies `connect_timeout`.
   - `backend/db.py` now adds `pool_timeout`.
   - Statement timeout now uses `SELECT set_config('statement_timeout', :statement_timeout_text, true)`.
   - `fetch_rows()` now checks the total deadline after execution and after row materialization.
   - Added non-live regression tests for bound timeout text and deadline enforcement through materialization.

5. Per-combination immutable registry
   - `backend/query_registry.py` derives immutable `QueryPlan`s from audited research registry primitives.
   - `sort_sql` and `filter_bindings` are `MappingProxyType`-backed and mutation is rejected by test.

6. No public internal version or arbitrary error leakage
   - `backend/research_registry.py` public registry payload no longer includes a `version` field.
   - `backend/schemas/research.py` now returns fixed safe public error payloads with correlation IDs.
   - `backend/routers/research.py` now uses only fixed safe public error details for unsupported queries and unavailable sample traces.

7. Frozen plans with immutable nested mappings
   - Covered by `test_query_plan_is_frozen_and_mapping_members_cannot_be_mutated`.

8. Pagination contract
   - `backend/query_execution.py` now issues a separate `COUNT(*)` query and returns truthful `total`.
   - Public result no longer invents unsupported scope metadata.
   - Covered by `test_total_uses_count_query_and_public_result_does_not_invent_scope_metadata`.

## TDD evidence

### Earlier RED evidence already captured before implementation

1. Frontend RED typecheck:

```text
node node_modules/typescript/bin/tsc --noEmit
```

Observed failure before the frontend compatibility fix:

- 13 TypeScript errors in `frontend/components/research-workspace.tsx`
- all caused by removed sanitized fields such as `source_view`, `data_fingerprint`, `adapter_version`, `context`, `data_version`, `source_columns`

2. Backend review-fix RED suite:

```text
python -m unittest tests.test_query_registry tests.test_query_execution tests.test_research_registry tests.test_db_config_safety -v
```

Observed failure before the review fixes:

- registry payload shape mismatches
- unsupported controls not rejected correctly
- request helpers using outdated capability ids
- missing timeout assertions
- research registry tests still expecting old public shape

These RED runs were preserved as the failure proof for the review-fix cycle before the production corrections below.

## GREEN verification commands and results

### Required Task 3 focused green command

Command:

```text
python -m unittest tests.test_query_registry tests.test_query_execution tests.test_research_registry -v
```

Result:

- `14/14` tests passed
- exit code `0`

### Extended review-fix regression command

Command:

```text
python -m unittest tests.test_query_registry tests.test_query_execution tests.test_research_registry tests.test_db_config_safety -v
```

Result:

- `20/20` tests passed
- exit code `0`

### Full backend verification

Command:

```text
python -m unittest discover -s tests -v
```

Result:

- `35/35` tests passed
- exit code `0`

### Frontend verification

Command:

```text
node node_modules/typescript/bin/tsc --noEmit
```

Result:

- passed
- exit code `0`

## Exact command log for the final verification pass

1. Focused required green command

   ```text
   python -m unittest tests.test_query_registry tests.test_query_execution tests.test_research_registry -v
   ```

   Result: `14/14` passed, exit `0`.

2. Extended review-fix regressions

   ```text
   python -m unittest tests.test_query_registry tests.test_query_execution tests.test_research_registry tests.test_db_config_safety -v
   ```

   Result: `20/20` passed, exit `0`.

3. Full backend suite

   ```text
   python -m unittest discover -s tests -v
   ```

   Result: `35/35` passed, exit `0`.

4. Frontend typecheck

   ```text
   node node_modules/typescript/bin/tsc --noEmit
   ```

   Result: passed, exit `0`.

## Implementation notes

### `backend/query_registry.py`

- Rebuilt the public capability registry as audited, per-combination entries rather than broad board unions.
- Resolved plans only from audited research registry primitives.
- Exposed only public-safe labels and allowlisted options.
- Rejected periods, filters, unsupported charts, unsupported sorts, and request/plan mismatches before SQL.

### `backend/query_execution.py`

- Validates request identity before any SQL.
- Builds SQL exclusively from immutable plan-owned metadata.
- Uses a separate count query for truthful totals.
- Returns browser-safe output with `period=None` and `data_updated_at=None` when not audited.

### `backend/db.py` and `backend/db_config.py`

- Added finite connection/pool timeout behavior.
- Switched statement timeout to bound `set_config`.
- Enforced request deadline through row materialization.

### `backend/research_registry.py`, `backend/schemas/research.py`, `backend/routers/research.py`

- Preserved registered v0.3 research combinations.
- Removed public internal version leakage.
- Removed raw arbitrary public error echoing.
- Kept the browser-safe evidence model sanitized.

### `frontend/lib/api.ts` and `frontend/components/research-workspace.tsx`

- Matched the frontend types to the sanitized API surface.
- Moved display of research request context to the client-owned `lastQueryRequest`.
- Replaced internal evidence notes with public-safe registry-query and execution metadata.

## Commit status

Task 3 changes are committed on the branch as:

- `fc11514 feat(OBEY-003): 建立经核查的安全查询注册表`
- `796f11d feat(OBEY-003): 建立经核查的安全查询注册表`

Post-commit worktree check:

- only unrelated user changes remain unstaged:
  - `frontend/next-env.d.ts`
  - `docs/superpowers/plans/2026-08-15-obey-version-update.md`

## Concerns

- None.

## Self-review

- Every reviewed behavior was covered by a focused failing regression test before the corresponding fix was relied on.
- The final public API boundary no longer exposes internal research metadata or internal version strings.
- The audited capability registry matches the Task 0 reviewed control surface and no longer invents unsupported options.
- The frontend no longer depends on stripped evidence fields and now typechecks cleanly.
- Request/plan mismatches, unsupported filters/periods/charts, and timeout regressions are now explicitly tested.
- Unrelated changes remained untouched and will remain excluded from the Task 3 commit.

## Scoped re-review round 1 follow-up (2026-08-16)

### Findings fixed in this round

1. Forged/replaced `QueryPlan` provenance bypass
   - `backend/query_execution.py` now resolves the authoritative plan from `DashboardQueryRequest` and rejects any supplied plan that is not the exact registry-owned instance before reading physical fields.
   - Added `test_forged_plan_is_rejected_before_any_sql_executes`, proving `dataclasses.replace()` cannot redirect SQL and zero SQL calls occur.

2. Shared absolute deadline across page and count queries
   - `backend/query_execution.py` now establishes one absolute deadline at executor entry using `monotonic()`.
   - Each `fetch_rows()` call now receives only the remaining request budget.
   - Statement timeout is clamped to the remaining request budget while preserving bound `set_config`.
   - If the deadline is already exhausted after the first query, the second query is never started.
   - `backend/db_config.py` and `backend/db.py` now align connect/pool timeouts to 4 seconds, matching the executor request budget instead of allowing 5-second acquisition waits to overrun the request.

3. Stable executable IDs for grouped/public capabilities
   - `backend/query_registry.py` public payload now publishes:
     - `observation` / `observation_id`
     - `observation_label`
     - `group_by` / `group_by_id`
     - `group_by_label`
   - This preserves stable executable ids while still exposing display labels.
   - `frontend/lib/api.ts` was updated to reflect the expanded public payload shape.

### TDD evidence for scoped re-review round 1

#### RED

Command:

```text
python -m unittest tests.test_query_registry tests.test_query_execution -v
```

Observed expected failures before the fixes:

- `test_forged_plan_is_rejected_before_any_sql_executes` failed because the forged plan executed instead of raising.
- `test_page_and_count_queries_share_one_absolute_deadline_and_second_query_gets_remaining_budget` errored because `query_execution` had no shared-deadline machinery and no `monotonic` hook.
- `test_no_second_query_begins_after_absolute_deadline_expires` errored for the same reason.
- `test_every_published_grouped_capability_exposes_stable_ids_and_round_trips` failed because capability payloads exposed labels without stable executable ids.

Result:

- exit code `1`

#### GREEN

Scoped rereview regression command:

```text
python -m unittest tests.test_query_registry tests.test_query_execution -v
```

Result:

- `10/10` tests passed
- exit code `0`

Extended verification:

```text
python -m unittest tests.test_query_registry tests.test_query_execution tests.test_research_registry tests.test_db_config_safety -v
```

Result:

- `24/24` tests passed
- exit code `0`

Full backend verification:

```text
python -m unittest discover -s tests -v
```

Result:

- `39/39` tests passed
- exit code `0`

Frontend verification:

```text
node node_modules/typescript/bin/tsc --noEmit
```

Result:

- passed
- exit code `0`

### Files changed in scoped re-review round 1

- `backend/db.py`
- `backend/db_config.py`
- `backend/query_execution.py`
- `backend/query_registry.py`
- `backend/tests/test_db_config_safety.py`
- `backend/tests/test_query_execution.py`
- `backend/tests/test_query_registry.py`
- `frontend/lib/api.ts`

Unrelated files still intentionally untouched:

- `frontend/next-env.d.ts`
- `docs/superpowers/plans/2026-08-15-obey-version-update.md`

## Scoped re-review round 2 follow-up (2026-08-16)

### Finding fixed in this round

1. Deadline-bounded connection acquisition
   - `backend/db.py` now enforces `request_timeout_ms` during physical/pool connection acquisition instead of only after `engine.connect()` returns.
   - The helper opens the connection on a daemon thread, returns promptly when the remaining request budget expires, and closes the connection if it completes after timeout.
   - This preserves all prior round-1 fixes:
     - bound `set_config('statement_timeout', ...)`
     - plan provenance rejection
     - stable public capability ids
     - shared remaining-budget logic at the executor level

### TDD evidence for scoped re-review round 2

#### RED

Command:

```text
python -m unittest tests.test_db_config_safety -v
```

Observed expected failure before the fix:

- `test_fetch_rows_connection_acquisition_honors_remaining_budget_instead_of_waiting_fixed_timeout` failed because `db.fetch_rows(..., request_timeout_ms=500)` waited the full fake `4.1` seconds inside connection acquisition before timing out.

Result:

- exit code `1`

#### GREEN

Focused DB verification:

```text
python -m unittest tests.test_db_config_safety -v
```

Result:

- `7/7` tests passed
- exit code `0`

Affected interaction verification:

```text
python -m unittest tests.test_query_execution tests.test_db_config_safety -v
```

Result:

- `13/13` tests passed
- exit code `0`

Full backend verification:

```text
python -m unittest discover -s tests -v
```

Result:

- `40/40` tests passed
- exit code `0`

### Files changed in scoped re-review round 2

- `backend/db.py`
- `backend/tests/test_db_config_safety.py`
- `.superpowers/sdd/2026-08-15-obey-version-update/task-3-report.md`
