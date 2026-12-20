---
name: deployment
description: >
  Load when preparing to deploy or checking production readiness. Manual invoke only — /deployment.
  Triggers on: "ready to deploy", "deploy checklist", "pre-deploy",
  "release this", "going to production", "merge to main".
  Do NOT use for: planning what to build — use feature-design or architecture instead.
disable-model-invocation: true
---

# Deployment

**Manual invoke only** (`/deployment`). Pre-deploy checklist and release readiness, not feature planning.

## Phase 0: Routing Gate

1. Announce `Active skill: deployment — release readiness check`. Read [GLOBAL.md](../GLOBAL.md) if not in context.
2. This skill is **manual-only** (`/deployment`): run it only when the user names it.
3. Feature design or architecture → stop and hand off to **feature-design** / **architecture** before the checklist. Production issue → `/incident-response`.

Input: text after the skill name + context.

## Rules

1. Same checklist every release. A line whose part this project does not have is `n/a — <reason>`, and the rest is still checked.
2. CI tests the exact commit/image that deploys. No untested build to prod.
3. Local, staging, prod differ only in documented config.
4. Know the rollback before shipping.
5. Schema before code (or as documented); backward compatible when rolling.

## Pre-Deploy Checklist

Skip with `n/a — <reason>` only when the part is absent: database lines with no stored data; CORS, callback URLs, and browser clients with no browser app; health and readiness with no long-running service; the authenticated API path with no API auth; Docker image lines when the release is not an image; staging when staging does not exist.

### Code & CI
- [ ] All required CI checks green — **including automated tests**
- [ ] Tests ran on the **same commit or Docker image** being deployed
- [ ] No uncommitted critical fixes
- [ ] Version/changelog updated if the project requires it
- [ ] Feature flags default-safe for prod
- [ ] No localhost URLs, dev API keys, or debug-only paths in prod config

### Database & migrations
- [ ] Migrations reviewed (**db-schema** for risky DDL)
- [ ] Backfill plan for large data changes
- [ ] Rollback migration or compatibility window documented

### Environment parity (local ↔ staging ↔ prod)
- [ ] Required env vars listed in README, `.env.example`, or ops doc; prod values set in the deploy target
- [ ] Runtime/Docker image tag matches what was tested locally
- [ ] DB version and connection settings compatible (pool size, SSL, timeouts)
- [ ] External service, CORS, and callback URLs point to prod
- [ ] Paths, buckets, queues use prod resources; no local mocks enabled
- [ ] Staging smoke passed when staging exists; risky changes never skip straight to prod

### Security & config
- [ ] No secrets in diff
- [ ] Env vars documented and set in prod
- [ ] **security-review** done for auth/data-touching releases
- [ ] Rate limits and input size limits enabled where applicable

### Operations
- [ ] Rollback procedure documented (previous artifact / revert commit)
- [ ] Logs/metrics/traces wired for new endpoints or jobs (**observability**)
- [ ] Monitoring, alerts, or dashboards cover error rate and latency on new/changed paths
- [ ] On-call or owner identified

### Post-deploy
- [ ] Health / readiness endpoints return OK
- [ ] Smoke critical flows (same scenarios as **testing-strategy** P0 matrix)
- [ ] API release → one authenticated and one unauthenticated path verified
- [ ] Watch error rate and latency 15–30 min
- [ ] Announce or update status if user-facing

## Output

1. Kit projects → check `maturity.yml` first. Shape, scale, or parts changed since `last_assessed`, or `current_level` is below `target_level` → **maturity-gate** before the verdict, then list any failing checks as blockers.
2. Verdict: **Go** | **No-go** (blockers listed) | **Go with caveats**
3. List blockers with owner and fix before retry.
4. Kit projects → append to `project_context/ops.md` → **Release log**: `YYYY-MM-DD — environment — commit/image — verdict — blockers`.
5. **Go** for this release, and `current_level` meets `target_level` → that Release log line is stage 8's exit check: set `stage: 9`, `stage_name: learn` in `maturity.yml` and recommend **learn**.

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **code-review** | Pre-merge review not done |
| **quality-gate** | Lint, types, dead-code, scans not run on this commit |
| **maturity-gate** | Readiness not assessed or below target |
| **db-schema** | Migration risk |
| **security-review** | Auth/data release not reviewed |
| **testing-strategy** | Critical paths lack automated tests |
| **verify** | AC proofs not run |
| **observability** | New paths lack monitoring/alerts |
| **documentation** | Release notes or API docs stale |
| **compound** | Post-release lesson |
| `/incident-response` | Production issue during deploy — stop and switch |

## Anti-Patterns

- Friday deploy without a tested rollback
- Breaking schema change with no expand-contract plan
- Skipping staging for "small" changes
