## Task 4 Report

### Scope

- Implemented local-only data-versioned query cache infrastructure in `backend/query_cache.py` and `backend/data_version.py`.
- Bridged existing `TTLCache` callers onto the new versioned cache in `backend/cache.py`.
- Added configuration and app wiring in `backend/config.py` and `backend/app.py`.
- Added focused regression tests in `backend/tests/test_query_cache.py` and `backend/tests/test_data_version.py`.
- Did not touch user changes in `frontend/next-env.d.ts`.
- Did not touch the untracked plan at `docs/superpowers/plans/2026-08-15-obey-version-update.md`.

### RED Evidence

Command:

```text
python -m unittest tests.test_query_cache tests.test_data_version -v
```

Observed failure before implementation:

- `ModuleNotFoundError: No module named 'query_cache'`
- `ModuleNotFoundError: No module named 'data_version'`

This confirmed the new Task 4 modules and their behaviors were not already present.

### GREEN Evidence

Command:

```text
python -m unittest tests.test_query_cache tests.test_data_version -v
```

Result:

- Exit code `0`
- `Ran 10 tests in 0.003s`
- `OK`

Covered behaviors:

- versioned cache key normalization
- exact TTL policy mapping
- 1-minute empty-result TTL override
- same-key single-flight coalescing
- interactive saturation returning busy with preserved stale value
- separate export vs interactive concurrency budgets
- publish-only-after-audit version promotion
- failed candidate preserving current published version
- local single-process cache defaults (`512` entries / `128 * 1024 * 1024` bytes / prewarm limit `1`)

Command:

```text
python -m unittest discover -s tests -v
```

Result:

- Exit code `0`
- `Ran 50 tests in 0.538s`
- `OK`

### Changed Files

- `backend/app.py`
- `backend/cache.py`
- `backend/config.py`
- `backend/data_version.py`
- `backend/query_cache.py`
- `backend/tests/test_data_version.py`
- `backend/tests/test_query_cache.py`

### Commit

- Commit: `3dc2c5d`
- Message: `feat(OBEY-004): 实现数据版本缓存与并发保护`

### Concerns

- Existing service methods still use the legacy `get_or_set(key, producer)` interface, so the new cache semantics are introduced through the compatibility bridge in `backend/cache.py` rather than by changing every service call site. That keeps Task 4 inside the allowed file list, but richer browser-visible `busy` payload wiring would need a later task at the router/service contract level.
- The requested review skill expects a reviewer subagent, but that dispatch tool was not available in this subtask harness. I compensated with explicit RED/GREEN verification plus a full backend unittest discovery pass.
- Git warned that several backend files will normalize to `CRLF` on future checkout/touch. No line-ending policy was changed in this task.

### Self-Review

- Cache keys now embed published data version plus query structure version and normalize result-affecting inputs while excluding `chart_selection`.
- TTL policy is explicit and tested for capabilities/filter options (`12h`), aggregates (`24h`), details (`5m`), empty results (`1m`), and exports (`7d`).
- Same-key misses are coalesced; workload semaphores are separated for interactive/export/prewarm; saturation preserves stale values through `BusyQueryError.cached_value`.
- Data version publication does not replace the current published version unless audit succeeds; failed candidates leave the previous published version available.
- Startup prewarm remains background and non-blocking, now logged against the current published data version.

## Task 4 Repair After Independent Review

### Reviewed Root Causes

The independent review correctly identified six Important issues in the first Task 4 commit:

1. `/api/detail/export` still bypassed cache and never used the export workload or 7-day TTL.
2. Startup prewarm still reached cache through the default interactive path.
3. A single oversized cache value could still be admitted and exceed `max_bytes`.
4. Post-producer failures in serialization/storage leaked inflight state and the acquired permit.
5. Busy state could not distinguish “no stale value” from “stale cached value is actually `None`”, and the bridge could silently hide busy.
6. Legacy bridge category inference depended on raw key substrings, so user-controlled filter text could influence category/workload classification.

### Repair RED Evidence

Command:

```text
python -m unittest tests.test_task4_cache_repairs -v
```

Observed failures before repair:

- `AttributeError: 'BusyQueryError' object has no attribute 'has_cached_value'`
- `AttributeError: 'TTLCache' object has no attribute 'run_with_workload'`
- export path made `0` cache calls instead of `1`
- oversized entry was cached (`calls["count"] == 1`, expected `2`)
- user-controlled `export` substring forced wrong category (`exports` instead of `aggregates`)
- follow-up call after post-producer failure remained blocked, proving leaked inflight/permit state

### Repair GREEN Evidence

Command:

```text
python -m unittest tests.test_task4_cache_repairs -v
```

Result:

- Exit code `0`
- `Ran 6 tests in 0.008s`
- `OK`

Covered repairs:

- actual export path uses `workload="export"` and `category="exports"`
- prewarm scope marks cache calls as `prewarm`
- oversized single values are returned but not admitted to cache
- post-producer failures clean up inflight/event/permit in `finally`
- busy errors distinguish stale `None` from absent stale state
- user input can no longer force export classification through substring matching

Command:

```text
python -m unittest tests.test_query_cache tests.test_data_version tests.test_task4_cache_repairs -v
```

Result:

- Exit code `0`
- `Ran 16 tests in 0.004s`
- `OK`

Command:

```text
python -m unittest discover -s tests -v
```

Result:

- Exit code `0`
- `Ran 56 tests in 0.528s`
- `OK`

### Repair Changed Files

- `backend/app.py`
- `backend/cache.py`
- `backend/query_cache.py`
- `backend/service_detail.py`
- `backend/tests/test_task4_cache_repairs.py`

### Repair Concerns

- `backend/service_detail.py` was outside the original narrow Task 4 file list, but it was the smallest necessary place to connect the real `/api/detail/export` path to the export workload and 7-day TTL. This is documented because the review explicitly required repairing the actual export path, not only the bridge.
- The compatibility bridge now defaults to raising `BusyQueryError` unless a caller explicitly asks for stale fallback with `stale_if_busy=True`. That preserves accurate busy/stale signaling, but browser-facing “busy while retaining previous result” UX still needs a later router/service contract task to expose that state intentionally.
- The worktree still preserves the unrelated user modification `frontend/next-env.d.ts` and the untracked plan file unchanged.

### Repair Self-Review

- Export and prewarm now consume distinct workloads in real execution paths instead of only in isolated cache-core tests.
- Capacity is now enforced as admission control for oversized entries, not only as post-hoc eviction.
- Owner cleanup now covers all owner-side work after producer return, including size estimation and storage.
- Busy signaling is explicit enough to distinguish stale `None` from no stale cache entry.
- Category inference no longer depends on raw user-controlled substrings like `"export"` appearing in filter values.

## Task 4 Re-Review Fix

### Re-Review Root Cause

The scoped re-review found one remaining Important issue in the repaired cache core:

- when an owner successfully produced an oversized same-key result that was intentionally not admitted to persistent cache, coalesced waiters still woke up and only checked `_entries`, so they raised `RuntimeError("coalesced query finished without cache entry")` instead of receiving the owner’s actual successful result.

The underlying cause was that inflight state tracked only completion/error signaling, not the completed successful value itself, and it had no explicit presence flag to distinguish “successful result is `None`” from “no completed result stored.”

### Re-Review RED Evidence

Command:

```text
python -m unittest tests.test_task4_cache_repairs.Task4RepairTests.test_coalesced_waiters_receive_same_oversized_successful_result_even_when_not_cached -v
```

Observed failure before fix:

- waiter thread raised `RuntimeError: coalesced query finished without cache entry`
- only one caller received the successful result, so `results == [None]` instead of `[None, None]`

### Re-Review GREEN Evidence

Command:

```text
python -m unittest tests.test_task4_cache_repairs.Task4RepairTests.test_coalesced_waiters_receive_same_oversized_successful_result_even_when_not_cached -v
```

Result:

- Exit code `0`
- `Ran 1 test in 0.001s`
- `OK`

Command:

```text
python -m unittest tests.test_task4_cache_repairs -v
```

Result:

- Exit code `0`
- `Ran 7 tests in 0.003s`
- `OK`

Command:

```text
python -m unittest discover -s tests -v
```

Result:

- Exit code `0`
- `Ran 57 tests in 0.535s`
- `OK`

### Re-Review Changed Files

- `backend/query_cache.py`
- `backend/tests/test_task4_cache_repairs.py`

### Re-Review Self-Review

- `_InflightCall` now stores the completed successful result plus `has_result`, so a legitimate `None` can be handed to waiters without ambiguity.
- Waiters increment/decrement an explicit `waiters` count and consume inflight success/error state before the inflight record is removed.
- Owner cleanup still runs in `finally`, but inflight removal now waits until all coalesced waiters have consumed the owner result or error.
