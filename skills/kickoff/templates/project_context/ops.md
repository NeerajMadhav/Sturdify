# Ops

How to run, test, and operate the project. **verify** and **maturity-gate** take their commands from here, so keep them exact and current.

## Commands

| Purpose | Command |
|---------|---------|
| Install | |
| Run locally | |
| Unit tests | |
| Integration / E2E tests | |
| Lint | |
| Format | |
| Type check | |
| Build | |
| Migrate (apply / rollback) | `n/a — no stored data` when the project stores none |
| Dependency scan | |
| Dead-code check | |
| Load test | `n/a — no deployed service` when there is none |
| Eval (AI features only) | `n/a — no model calls` when the product calls none |

## AI eval baselines
<!-- Only if the product calls models (ai-features). The single home for thresholds and baselines. -->

| Feature | Eval set | Threshold | Baseline | Date |
|---------|----------|-----------|----------|------|

## Environments
<!-- dev / staging / production: URL, how to deploy, who can deploy. -->

## Configuration
<!-- Required env vars (names only, never values) and what each does. -->

## Observability
<!-- Logging library and format, where logs go, dashboards, alert owner. -->

## Agent skills
<!-- Maintained by skill-scout. Action: installed | updated | blocked | asked | created | failed. -->

| Date | Skill | Source | Action | Reason |
|------|-------|--------|--------|--------|

## Release log
<!-- Written by /deployment: YYYY-MM-DD — environment — commit/image — Go | No-go | Go with caveats — blockers -->

## Runbook
<!-- Common failures and what to do. Updated by incident-response after each incident; link incident notes. -->
