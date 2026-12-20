---
name: maturity-gate
description: >
  Load when scoring how ready a project is — prototype, demo, client MVP, or production — with evidence.
  Triggers on: "is this production ready", "is this an MVP or a prototype", "maturity score",
  "can clients use this", "what is missing for production", "readiness check", "harden this project".
  Do NOT use for: the release checklist itself — the user runs /deployment.
  Do NOT use for: reviewing one diff — use code-review or security-review.
---

# Maturity Gate

Score the project against cumulative readiness levels with **evidence**; list what blocks the target level. Output score + gaps, never fixes (fixes go to the tracker and the owning skill). Owns stage 7 (Harden) of the **Project Stage Machine** in [GLOBAL.md](../GLOBAL.md) (read it if not in context).

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`.
2. Another skill fits → stop, name it, hand off. No `project_context/maturity.yml` → **adopt** (existing code) or **kickoff** (new).
3. Production outage → user runs `/incident-response`. Release readiness → `/deployment`. User wants to ship now → score first, then tell them to run `/deployment`.

Input = text after the skill name + conversation context.

## Core Principles

1. **Cumulative levels:** `prototype` → `demo` → `client-mvp` → `production`. A level counts only when it and every lower level pass.
2. **Evidence or it did not happen.** Each `pass` cites a file path, test name, CI job, or command output. No evidence → `unknown`, which blocks like `fail`.
3. **`n/a` needs a reason.** E.g. tenant isolation is `n/a` only if `product.md` says single customer.
4. **Human sign-off on high-risk checks:** auth, tenant isolation, backups/restore, secrets → show the evidence; write `pass` only after the user confirms it.

## Workflow

### Phase 1: Fit checks, then load them

Read `product.md`, `requirements.md`, the code, and which of `ui.md`, `backend.md`, `data.md`, and `ml.md` exist. A missing context file means that part is absent only when those sources also show no such part.

Fit `project_context/maturity.yml` before scoring, and again when this skill is asked to re-fit after the project gains a part:

1. Keep every id. Rewrite each `check` so it names this project's P0 surfaces and the scale numbers in `product.md`. Do not lower the requirement. Quote a check whose text contains `: `. If a scale number is still marked `assumed`, the evidence says so.
2. `n/a` only when the subject cannot exist: no screens, no user accounts, no stored data, no AI feature, one customer, no personal data. Evidence: `n/a — <reason>`.
3. A subject that now exists turns that `n/a` back to `unknown`. Fitting never writes `pass`.
4. A check that already has evidence keeps its meaning. If the new wording is no longer covered by that evidence, set status back to `unknown`.
5. A stated requirement the template does not cover gets a new id `PRJ-1`, `PRJ-2`, at the level it belongs to. Never delete a template id.
6. For a deployed service, load, backup, and zero-downtime checks stay when the target level includes them. Put this project's peak numbers in the check text. Do not mark them `n/a` because the first deploy is one instance. No deployed service → load and zero-downtime are `n/a — no deployed service`. Backup stays tied to stored data.

Then set `checks_fitted: true` and read the fitted `checks` list. It is the source of truth for this project.

### Phase 2: Evaluate each check

For levels up to and including `target_level`:

1. Find evidence: read code, configs, CI files, tests; run safe read-only or test commands from `ops.md`. Never run destructive commands, migrations, or anything against production.
2. Set `status`: `pass` | `fail` | `unknown` | `n/a`. Fill `evidence` with the path or command plus the decisive result. High-risk → user sign-off first.

### Phase 3: Compute and record

1. `current_level` = highest level where every check (and every lower level) is `pass` or `n/a`. None → `none`.
2. Write statuses, evidence, `current_level`, `last_assessed` (today) to `maturity.yml`.
3. Each `fail` or `unknown` at or below `target_level` → upsert a row in `project_context/tracker.md` (check id as ID, owning skill). Rows whose check now passes → `done`.

### Phase 4: Report

```markdown
## Maturity: [current_level] (target: [target_level])

| Level | Passed | Failed | Unknown |
|-------|--------|--------|---------|

### Blocking the target
| Check | Status | Why it matters | Owner skill |
|-------|--------|----------------|-------------|

### Next action
[Highest-risk blocker] → run **[skill]**
```

`current_level` reaches `target_level` → say so; tell the user to run **`/deployment`** for the release checklist.

## Cross-Skill Routing

| Skill | When |
|---|---|
| **security-review** | Auth, authz, tenancy, secrets, or rate-limit checks fail |
| **testing-strategy** | P0 paths lack tests |
| **observability** | Logging, request IDs, alerts missing |
| **db-schema** | Migrations unversioned or no rollback path |
| **performance** | Load evidence required and missing |
| **adopt** | No `project_context/` yet |
| **guide** | What to do after scoring |
| `/deployment` | Target level reached; release checklist |

## Anti-Patterns

- `pass` from code that looks right, with no test, config, or command proving it
- Treating `unknown` as `pass`
- Fixing gaps here instead of routing them
- Declaring production-ready without tested restore, alerts, and rollback
- Scoring the starter checklist without fitting it to this project
