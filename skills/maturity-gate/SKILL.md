---
name: maturity-gate
description: >
  Score readiness with evidence: prototype, demo, client MVP, production. Triggers on: "is this production ready", "is this an MVP", "can clients use this", "what is missing for production", "readiness check", "harden this project". Do NOT use for: the release checklist (/deployment).
---

# Maturity Gate

Score the project against cumulative readiness levels with **evidence**; list what blocks the target level. Output score + gaps, never fixes (fixes go to the tracker and the owning skill). Owns stage 7 (Harden) of the **Project Stage Machine** in [GLOBAL.md](../GLOBAL.md) (read it if not in context).

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`.
2. Another skill fits → stop, name it, hand off. No `project_context/maturity.yml` → score in the reply against `../kickoff/templates/project_context/maturity.yml`, writing no files; offer **adopt** (existing code) or **kickoff** (new) to keep the score.
3. Production outage → user runs `/incident-response`. Release readiness → `/deployment`. User wants to ship now → score first, then tell them to run `/deployment`.

Input = text after the skill name + conversation context.

## Core Principles

1. **Cumulative levels:** `prototype` → `demo` → `client-mvp` → `production`. A level counts only when it and every lower level pass.
2. **Evidence or it did not happen.** Each `pass` cites a file path, test name, CI job, or command output. No evidence → `unknown`, which blocks like `fail`.
3. **`n/a` needs a reason.** E.g. tenant isolation is `n/a` only if `product.md` says single customer.
4. **Correct wrong scores.** A `pass` whose evidence no longer holds (file gone, test failing, setting changed) → set it back with the new evidence and say so, whoever wrote it.
5. **Human sign-off on high-risk checks:** auth, tenant isolation, backups/restore, secrets → show the evidence; write `pass` only after the user confirms it.

## Workflow

### Phase 1: Fit checks, then load them

Read `product.md`, `requirements.md`, the code, and which of `ui.md`, `backend.md`, `data.md`, and `ml.md` exist. A missing context file means that part is absent only when those sources also show no such part.

First add what is new: compare ids with `../kickoff/templates/project_context/maturity.yml`. A template id missing from this project's file → append it at its level with status `unknown`, and tell the user which were added.

Fit `project_context/maturity.yml` before scoring, and again when this skill is asked to re-fit after the project gains a part:

1. Keep every id. Rewrite each `check` so it names this project's P0 surfaces and the scale numbers in `product.md`. Do not lower the requirement. Quote a check whose text contains `: `. If a scale number is still marked `assumed`, the evidence says so.
2. `n/a` only when the subject cannot exist: no screens, no user accounts, no stored data, no AI feature, one customer, no personal data. Evidence: `n/a — <reason>`.
3. A subject that now exists turns that `n/a` back to `unknown`. Fitting never writes `pass`.
4. A check that already has evidence keeps its meaning. If the new wording is no longer covered by that evidence, set status back to `unknown`.
5. A stated requirement the template does not cover gets a new id `PRJ-1`, `PRJ-2`, at the level it belongs to. Never delete a template id.
6. For a deployed service, load, backup, and zero-downtime checks stay when the target level includes them. Put this project's peak numbers in the check text. Do not mark them `n/a` because the first deploy is one instance. No deployed service → load and zero-downtime are `n/a — no deployed service`. Backup stays tied to stored data.

Then set `checks_fitted: true` and read the fitted `checks` list. It is the source of truth for this project.

### Phase 2: Evaluate each check

For levels up to and including `target_level`. **Re-scoring:** only checks that are `fail` or `unknown`, and `pass` checks whose code or settings changed since `last_assessed`; the full list before the first real users and before a release. One command or CI run can be the evidence for several checks; do not run it once per check.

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

Owner skill per check (every template id has one):

| Skill | When |
|---|---|
| **backend** | PR-1, DE-3, DE-4, MVP-4, MVP-16 |
| **documentation** | PR-2 |
| **feature-design** | DE-1, MVP-17 |
| **security-review** | DE-2, MVP-1, MVP-2, MVP-3, MVP-8, MVP-11, MVP-20, MVP-22, MVP-25, PRD-5, PRD-8 |
| **db-schema** | MVP-5, MVP-12, MVP-14, MVP-23, PRD-1 |
| **testing-strategy** | MVP-6 |
| **quality-gate** | MVP-7 |
| **dependency-upgrade** | MVP-10 |
| **observability** | MVP-9, MVP-15, PRD-2, PRD-7 |
| **performance** | MVP-13, PRD-6 |
| **ai-features** | MVP-18 |
| **architecture** | MVP-19, MVP-24, PRD-3, PRD-4, PRD-9 |
| **accessibility** | MVP-21 |
| **adopt** | No `project_context/` yet |
| **guide** | What to do after scoring |
| `/deployment` | Target level reached; release checklist |

## Anti-Patterns

- `pass` from code that looks right, with no test, config, or command proving it
- Treating `unknown` as `pass`
- Fixing gaps here instead of routing them
- Declaring production-ready without tested restore, alerts, and rollback
- Scoring the starter checklist without fitting it to this project
