# Task 2 report — truthful deployment copy

## Scope

Implemented only the deployment wording surfaces: the environment banner, maintenance page, package test script, and a pure deployment-copy module. No server, database, firewall, API, SSH, or deployment scripts were changed.

## Red-green evidence

1. Added `frontend/lib/deployment-copy.test.mjs` and `test:deployment` before the module existed.
2. Confirmed the expected RED failure: Node reported `ERR_MODULE_NOT_FOUND` for `lib/deployment-copy.mjs`.
3. Added the smallest pure module with exactly `local-test` and `protected-public-ip` modes. Missing and unknown modes fall back to `local-test`; returned copies are frozen.
4. Confirmed GREEN: both Node tests pass.

## Verification

- `npm.cmd run test:deployment` — 2 passed, 0 failed.
- `npx.cmd tsc --noEmit` — exit 0.
- `npm.cmd run lint -- components/environment-banner.tsx app/maintenance/page.tsx lib/deployment-copy.mjs lib/deployment-copy.test.mjs` — exit 0.
- `git diff --cached --check` — clean before commit.

## Deployment wording

`protected-public-ip` explicitly names trusted HTTPS and Caddy outer authentication while stating that application accounts, roles, and formal download authorization are not enabled. It does not claim deployment gaps that are disproven by the verified server state. The conservative local-test copy remains the default.

## Follow-up

Runtime behavior still depends on the build-time `NEXT_PUBLIC_EMPLOY26_DEPLOYMENT_MODE` value. No runtime network call or credential is introduced.

## Round 1 evidence fix: exact TDD commands and observed output

The RED check was run before `frontend/lib/deployment-copy.mjs` existed:

```powershell
Set-Location frontend
node --test lib/deployment-copy.test.mjs
```

Actual relevant stderr/output:

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module 'C:\Users\AUS-Babe\Desktop\华南原神大学.monster\EmployDashboard-research-workbench-v0.3\frontend\lib\deployment-copy.mjs' imported from C:\Users\AUS-Babe\Desktop\华南原神大学.monster\EmployDashboard-research-workbench-v0.3\frontend\lib\deployment-copy.test.mjs
code: 'ERR_MODULE_NOT_FOUND'
✖ lib\deployment-copy.test.mjs (85.4399ms)
✖ lib\deployment-copy.test.mjs
  'test failed'
```

This failure was expected because the test imports the module that the next TDD step had not created yet. The package-script equivalent was also run as `Set-Location frontend; npm.cmd run test:deployment`, which invoked the same Node test command.

After creating the module, the GREEN check was run with:

```powershell
Set-Location frontend
npm.cmd run test:deployment
```

Observed result: `2 passed, 0 failed` (both deployment-mode tests passed).

Covering static checks were then run:

```powershell
npx.cmd tsc --noEmit
npm.cmd run lint -- components/environment-banner.tsx app/maintenance/page.tsx lib/deployment-copy.mjs lib/deployment-copy.test.mjs
```

Observed results: TypeScript exited 0; target ESLint exited 0. `git diff --check` was clean before this documentation-only commit.
