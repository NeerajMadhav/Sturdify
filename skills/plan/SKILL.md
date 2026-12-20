---
name: plan
description: >
  Load when turning a spec, a feature idea, or a bug fix that touches 3 or more files into an implementation plan — task breakdown,
  file touch list, sequencing, and risks. Triggers on: "plan implementation", "break this down",
  "how should we build", "implementation plan", "task breakdown", "what files to change",
  "plan the build", "tech plan", "step by step implementation".
  Do NOT use for: product behavior or scope — use feature-design instead. Do NOT use for: writing code — use backend or frontend.
---

# Plan

Turn WHAT (spec, idea, bug) into HOW: ordered tasks, files, dependencies, risks. Never write production code.

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`. Read [GLOBAL.md](../GLOBAL.md) if not in context.
2. Request fits another skill → stop, name it, hand off. Production outage → `/incident-response`. Release readiness → `/deployment`.
3. Scope or acceptance criteria open → **feature-design** / **brainstorm**. Tech choice unresolved → **architecture**. One obvious one-file change, or code wanted now with a plan already written → **backend** / **frontend** / **debug**. Repo-wide debt → **tech-debt**.

Input: text after the skill name + context (spec path `docs/features/...`, requirements, bug, description). Empty → ask: "What should I plan? Point me at a spec file or describe the work in a sentence."

## Rules

1. Name real files and patterns from the repo, never hypothetical ones.
2. Order: schema/migrations → handlers; contracts → clients; tests with or right after behavior.
3. Each task is reviewable/committable alone. State every blocked-by dependency.
4. Small fix → short plan. Cross-cutting → full sections.
5. Present numbered steps with lettered substeps, plain words ([Communication](../GLOBAL.md#communication)).

## Workflow

### Phase 1: Gather context

1. Read the input artifact (spec, issue, ADR).
2. Scan adjacent features, conventions, test layout, migration tooling.
3. Read constraints: `AGENTS.md`, `CLAUDE.md`, `.cursor/rules/`, `.claude/`, CI.
4. `project_context/` exists → read `architecture.md` (boundaries, tenancy), `data.md` (migration policy), `security.md`, `ops.md` (real verify commands), `backend.md` / `ui.md` (conventions, if present), `preferences.md`. Tasks must fit them; a task that changes one must say so.

### Phase 2: Resolve open technical questions

Ask only what blocks task order, one at a time, unless the spec answers it: new API or extend? migration? feature flag / dark launch? which test types exist here?

### Phase 2b: Size and order tasks

Size: **XS** 1 file (function/config) · **S** 1–2 (component/endpoint) · **M** 3–5 (feature slice) · **L** 5–8 → split · **XL** 8+ → must decompose.

- Sequential: migrations, shared state, dependency chains, contract before parallel clients.
- Parallel-safe: independent slices; docs/tests for finished units.
- Shared API contract → lock it in **api-design** before parallel **backend** / **frontend**.

### Phase 3: Write implementation plan

Write the file before offering handoff: `docs/plans/YYYY-MM-DD-<kebab-name>-plan.md`. Omit sections with no value.

```markdown
---
title: [Plan title]
status: draft            # draft | approved | in-progress | done
created: YYYY-MM-DD
source: [spec path, issue, or description]
---

# [Plan title]

## Progress
<!-- Updated by execute after every step. Tick a unit only when its Verify proof passed. A checked box without proof is not done. -->
- [ ] U1 — [name]
- [ ] U2 — [name]

**Resume:** not started   <!-- e.g. "U2 — step 3b next; implementer done, verifier failed AC-F3-4" -->

## Findings
<!-- Research not yet a decision. Path or URL + one line. Promote to Decisions or learnings when verified. -->
- 

## Errors encountered
<!-- Do not retry the same approach unchanged. -->
| Error | Attempt | Resolution |
|-------|---------|------------|
| | 1 | |

## Summary
[1–3 sentences: what will be built or fixed and approach]

## Prerequisites
- [ ] [Dependency, flag, env, or upstream merge]

## Implementation tasks

### U1. [Unit name] (F-3)
**Goal:** ...
**Covers:** AC-F3-1, AC-F3-2 (from spec; reuse these IDs in test names and the commit message)
**Reviews:** architect | data-reviewer | security-auditor | ui-reviewer | evaluator — the ones this unit triggers (see **execute**)
**Files:** `path/to/file` (create | modify)
**Steps:**
1. [Step name]
   a. [Substep — smallest doable action]
   b. [Substep]
2. [Step name]
   a. ...
**Tests:** unit / integration — list P0 scenarios this unit covers
**Validation scenarios:** [invalid input, auth, boundary — from testing-strategy matrix]
**Env / deploy notes:** [new env vars, migration order, prod-only config — or "none"]
**Verify:** [test command or manual check]

### U2. ...

## Test coverage summary
| Scenario | Unit | Integration | E2E/Smoke | Covered by unit |
|----------|------|-------------|-----------|-----------------|
| ... | | | | U1, U2 |

## Sequencing notes
[Why this order; migration before code, etc.]

## Risks & rollback
- [Risk → mitigation]

## Out of scope
- ...

## Handoff
- Build: **execute** (multi-unit) or **backend** / **frontend** (single unit)
- Tests: **testing-strategy** — validation matrix from acceptance criteria
- Verify: **verify** — run AC proofs before merge
- Review: **quality-gate**, then **code-review** + **security-review** if auth/data or high-risk
- Ship: **`/deployment`** — only after **verify** P0 pass + CI on deploy artifact
```

`project_context/tracker.md` exists → add one row per unit: ID `<plan-slug>/U1`, owner `execute`, status `todo`, Source = plan path.

### Phase 4: Handoff

1. Give the plan path. Ask for approval before any implementation, unless the user already said "plan and build".
2. Offer: **Refine plan** · **Execute plan** (**execute**) · **Build one unit only** (**backend**, **frontend**, **db-schema**, **integration**) · **Add tests plan** (**testing-strategy**) · **Done for now**.
3. Never implement unless the user explicitly chooses to build.

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **feature-design** | No spec, or product gaps |
| **architecture** | Boundary/tech choice blocks tasks |
| **api-design** / **db-schema** | Contract or schema needed first |
| **execute** | Plan with 2+ units |
| **backend** / **frontend** | Single-unit or trivial plan |
| **testing-strategy** | Map AC to tests |
| **verify** | After execute — AC proof gate |
| **code-review** | After implementation |
| **compound** | Non-trivial lesson after ship |
| `/deployment` | Release checklist |

## Anti-Patterns

- Planning without reading the repo
- Tasks too big for one PR (split to S/M)
- No migration/rollback ordering
- Production units without tests or validation scenarios
- Implementation code in the plan
- Ticking Progress without a Verify proof, or treating a complete plan as a PASS
