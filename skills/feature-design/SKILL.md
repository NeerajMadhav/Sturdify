---
name: feature-design
description: >
  Load when the user wants to design or spec out a feature before implementation begins.
  Triggers on: "I want to add", "design this feature", "spec this out", "spec this feature",
  "how should this work", "what should this include", "before we build", "what should this feature do".
  Do NOT use for: improving or modifying an already-built feature — use improvement instead.
  Do NOT use for: implementation task breakdown or how to build — use plan instead.
---

# Feature Design

Spec **new** features so planning starts without re-deciding behavior. Never write code, pick libraries, or plan implementation.

## Phase 0: Routing Gate

Announce `Active skill: <name> — <one-line goal>`. Different skill fits → stop, name it, hand off. Outage → user runs `/incident-response`; release readiness → `/deployment`. Read [GLOBAL.md](../GLOBAL.md) if not in context.

- Improves, extends, or fixes shipped behavior, or refactors without changing product intent → stop; route to **improvement**.

## Rules

1. Spec = behavior, actors, flows, scope, acceptance criteria. File paths, APIs, code structure → **plan**.
2. Small feature → compact spec. Ambiguous or cross-cutting → fuller sections.
3. One question at a time; blocking question tool if available, else numbered options.
4. Smallest feature that delivers value. Defer speculative capabilities explicitly.
5. Input empty → ask: "What new feature would you like to design? Describe the problem or capability in a sentence or two." Do not proceed without it.

## Workflow

### Phase 1: Confirm New Feature

Signals "improve", "enhance", "polish", "refactor", "make X better", or tuning shipped behavior → suggest **improvement** and stop. Otherwise state: "Designing a new feature: [short name]."

### Phase 2: Grounding Scan

Shallow orientation only:

1. Read `AGENTS.md`, `CLAUDE.md`, `README.md`, `.cursor/rules/`, `.claude/` when present.
2. Read `project_context/` `product.md`, `requirements.md`, `architecture.md`, `security.md`, `preferences.md` when present. Spec must not contradict them; if it must → flag the conflict and ask.
3. Note adjacent features, conventions, and constraints (auth, roles, data model, platform limits).

### Phase 3: Design Dialogue

Ask only what changes the spec; skip what is clear:

| Topic | Purpose |
|-------|---------|
| Problem & outcome | Why build this; what changes for users |
| Actors | Who uses it; permissions or roles |
| Core flows | Happy path and key variations |
| Scope | In scope now vs deferred |
| Non-goals | Explicit exclusions |
| Edge cases | Errors, empty states, limits |
| Success criteria | How to know it works |

Natural options → single-select. User vague → propose 2–3 concrete directions.

### Phase 4: Write Feature Spec

**Required** before handoff. **Path:** `docs/features/YYYY-MM-DD-<kebab-name>-spec.md` (create the folder if missing; today's date; 3–5 word name; repo-relative file references). `project_context/requirements.md` exists → add or update this feature's row with the spec path.

Template (omit sections that add no value):

```markdown
---
title: [Feature name]
feature: F-n            # ID from project_context/requirements.md; add the row there if new
status: draft
created: YYYY-MM-DD
---

# [Feature name]

## Summary
[1–3 sentences: what this feature is and why it matters]

## Task brief
<!-- Agentic handoff shape (Template M ideas). Keep short; AC table below is still required. -->
- **Objective:** [one sentence — what to build or change, and why if it affects approach]
- **Context:** [what exists now — files, behavior, stack, failed attempts]
- **Target state:** [what done looks like — binary where possible]
- **Scope:** work only in [paths]; do not touch [forbidden paths]
- **Constraints:** [stack, no unrequested features, naming]
- **Action boundaries:** proceed on reversible in-scope work; stop and ask before destructive or irreversible actions

## Problem
[What pain or opportunity this addresses]

## Users & Actors
[Who interacts with this feature and in what capacity]

## Goals
- [Measurable or observable outcomes]

## Non-Goals
- [Explicit exclusions]

## Core Flows

### [Flow name]
1. [Step]
2. [Step]
...

## Scope

### In scope
- ...

### Deferred
- ...

## Edge Cases & Errors
- [Situation → expected behavior]

## Agent Boundaries (Always / Ask / Never)

| Tier | Rules for the implementing agent |
|------|----------------------------------|
| **Always** | [Must do every time — e.g. validate input, authZ, run tests] |
| **Ask** | [Pause and confirm — e.g. breaking API change, new dependency] |
| **Never** | [Forbidden — e.g. commit secrets, skip migrations, prod deploy without /deployment] |

## Acceptance Criteria

Each criterion must be **executable** — a reviewer or agent can prove pass/fail without guessing.

| ID | Given / When / Then | Priority | Proof |
|----|---------------------|----------|-------|
| AC-Fn-1 | **Given** … **When** … **Then** … | P0 | `command to run` → expected output |
| AC-Fn-2 | … | P0 | `pytest path::test_name` → pass |
| AC-Fn-3 | **Error path:** … | P0 | `curl ...` → 400 + error shape |

**Required:** At least one P0 happy path, one P0 error path, one P0 auth/permission case if multi-user.

## Open Questions
- [Unresolved items, tagged blocking or deferred]

## Context & Patterns
[Relevant existing features, conventions, or constraints from Phase 2]
```

**Quality bar** — all must hold: an outsider knows **what** to build; Task brief filled for agentic handoff; scope incl. deferred is explicit; every P0 AC has **Given/When/Then** and a **Proof** command; ≥1 error-path and ≥1 edge-case AC; Always/Ask/Never stated; open questions labeled blocking vs deferred.

### Phase 5: Handoff

Confirm the path, then offer: **Refine the spec** · **architecture** · **api-design** / **db-schema** · **plan** (default for non-trivial) · **execute** · **backend** / **frontend** (single-unit or trivial only) · **testing-strategy** · **documentation** · **Done for now**. Never start coding unless the user explicitly chooses to build.

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **brainstorm** | Direction still fuzzy |
| **architecture** | Boundaries or tech choice affect the feature |
| **api-design** / **db-schema** | New contracts or tables |
| **plan** | Spec done; need HOW (default) |
| **execute** | Multi-unit plan exists |
| **backend** / **frontend** | Trivial single-unit work |
| **testing-strategy** | AC need test mapping |
| **verify** | After implementation — prove AC |
| **documentation** | User-facing docs ship with it |
| `/deployment` | User asks if spec is production-ready |

## Anti-Patterns

- Code or pseudo-code with real imports
- Expanding scope beyond what the user confirmed
- Chat-only design without the spec file
- Checkbox AC without Proof commands — use the table format
