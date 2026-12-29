---
name: adopt
description: >
  Bring Sturdify into an existing, in-progress codebase and find its stage. Triggers on: "adopt this project", "adopt this repo", "use the kit here", "set up project context for existing code". Do NOT use for: empty repos (kickoff) or only understanding code (explore).
---

# Adopt

Bring an in-progress project into the kit without rewriting it: draft `project_context/` from real code, place it on the stage machine, turn gaps into a prioritized backlog.

## Phase 0: Routing Gate

Announce `Active skill: <name> — <one-line goal>`. Different skill fits → stop, name it, hand off. Outage → user runs `/incident-response`; release readiness → `/deployment`. Read [GLOBAL.md](../GLOBAL.md) if not in context; stages are in [PLAYBOOK.md](../PLAYBOOK.md#project-stage-machine).

- No meaningful code → **kickoff**. `project_context/` filled and current → **guide**. User wants a fix or feature now → route there; adopt later.

## Rules

1. Every context statement cites a repo path or says `Unknown — ask`.
2. Never overwrite. Fill empty sections; filled section → show the change and ask.
3. Write only in this project's `project_context/` (repo root) and `DESIGN.md`, never in the kit's templates; never change product code. Fixes go to the backlog.
4. Place the project at its real stage; record skipped checks as risks; never force a restart.

## Workflow

### Quick: save what is already known

User chose **Quick** ([when to ask](../PLAYBOOK.md#without-project-context-files)) → do only this, then stop:

1. Copy `architecture.md`, `ops.md`, `preferences.md`, `learnings.md`, `tracker.md` from `../kickoff/templates/project_context/` to `project_context/` in the repo root. Never overwrite.
2. Fill them from what this chat already read, with file paths. Do not open more files, except the manifest or CI file for the real run and test commands. The rest stays `Unknown — ask`.
3. Say which files were added. The Full phases below can run any time later and build on them.

### Phase 1: Set up

`project_context/` missing or incomplete → create the core files from `../kickoff/templates/project_context/` (relative to this SKILL.md), as **kickoff** Phase 1 step 1 does: never overwrite a file; only append missing `## ` sections. `ui.md`, `backend.md`, `data.md`, `ml.md` wait for the inventory (Phase 3).

### Phase 2: Inventory (read-only)

Subagents available → parallel `explorer`s per area group (e.g. stack + shape, data + tenancy, auth + config, tests + CI); else inline. **explore** techniques, orientation-level. Collect with file paths:

| Area | Look for |
|------|----------|
| Stack | Languages, frameworks, package manifests, lockfiles |
| Shape | Entry points, services, modules, how they communicate |
| Data | Database, ORM, migrations folder and tool, seed data |
| Auth | Login method, session/token handling, role checks |
| Tenancy | Org/tenant IDs in schema; how queries are scoped |
| Tests | Test folders, runner, what is covered |
| CI/CD | Pipeline files, what runs, deploy targets |
| Config | Env handling, secret storage, committed secrets (stop and report if found) |
| Ops | Logging library, health checks, monitoring |
| Docs | README, AGENTS.md, existing specs or plans |

### Phase 3: Draft context files

From evidence only: `product.md`, `requirements.md`, `architecture.md`, `security.md`, `ops.md` (real run and test commands). In `requirements.md` → **Raw input**, write that this project was adopted from existing code, with the date, and that no client requirements were pasted unless the user supplied them. Create from the template, citing the evidence, only what the inventory found: `data.md` (database, ORM, or migrations), `backend.md` (server routes or API: conventions, jobs, caches, rate limits), `ui.md` (screens or components: UI stack, routes), `ml.md` (training or fine-tuning scripts, datasets, model configs or checkpoints: datasets, base model, runs). If the inventory found screens and the repo has no `DESIGN.md`, copy `../kickoff/templates/DESIGN.md` to the repo root, fill it from the UI evidence, and link it from `ui.md` → Design system. Never overwrite an existing `DESIGN.md`. Name the skipped ones and why in the Phase 7 report. Rewrite the `security.md` role columns from the roles the inventory found. A part the project does not have stays out, and its section says `n/a — <reason>`. In `architecture.md`, mark Tenancy, Auth, AI features, and Scale rung `n/a — <reason>` when the inventory shows no shared customers, no user accounts, no model calls, or no deployed service. Intent the code cannot show (users, success metrics, non-goals) → ask one question at a time, or mark `Unknown — ask`.

### Phase 4: Score and place

Fit `maturity.yml` checks to this project with the rules in **maturity-gate** Phase 1, and set `checks_fitted: true`. Then:
1. No `target_level` → ask (recommend `client-mvp` for real users).
2. **maturity-gate** scores `current_level` with evidence and adds failing checks to `tracker.md`.
3. Stage = earliest Stage Machine stage whose exit check is unmet **and** blocks current work.
4. Earlier unmet checks → `skipped_checks`, reason `pre-kit project`.
5. Write `stage` and `stage_name` in `maturity.yml`.

### Phase 5: Gap backlog → `tracker.md`

Failed checks are already there (ID = check id). Add each blocking `Unknown — ask` with its owning skill. Order all rows by risk:

1. Security and data loss (committed secrets, missing authz; tenant isolation only with more than one customer; backups only with stored data)
2. Correctness (no tests on P0 paths, no CI)
3. Operability (no logs; no health checks only when there is a long-running service)
4. Everything else

### Phase 6: Skills

Run **skill-scout** with the detected stack. Unfamiliar codebase with several components → skill-scout offers Archify (ask first).

### Phase 7: Report

Plain language: what the project is, stage, current vs target level, top 3 risks, next action (usually **security-review** for critical gaps, else what **guide** would say). Open inventory questions and unverified notes go to Checkpoint **Findings** (path + one line), not Decisions or learnings.
## Cross-Skill Routing

| Skill | When |
|-------|------|
| **kickoff** | No meaningful code |
| **explore** | Deep dive on one area |
| **maturity-gate** | Score current level (Phase 4) |
| **security-review** | Critical security gap |
| **tech-debt** | Cleanup beyond maturity gaps |
| **guide** | Next step after adoption |
| **skill-scout** | Skills for the detected stack |

## Anti-Patterns

- Rewriting or "cleaning up" code during adoption
- Overwriting team-written context
- Context without file evidence
- Forcing the project back to stage 0
