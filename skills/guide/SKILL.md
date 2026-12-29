---
name: guide
description: >
  Where the project stands and the one next step. Triggers on: "what next", "where are we", "guide me", "next step", "what stage are we in", "I'm lost", "how do I continue". Do NOT use for: doing that step (the named skill does it).
---

# Guide

Tell the user, in plain language, **where the project is** and **the one next action**, with the skill to run. Read state only; never change code or do the work. Follow [GLOBAL.md](../GLOBAL.md) (read it if not in context); stages: [PLAYBOOK.md](../PLAYBOOK.md#project-stage-machine).

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`.
2. Another skill fits → stop, name it, hand off. User asks to build, spec, or fix something specific → that skill directly.
3. Production outage → user runs `/incident-response`. Release readiness → `/deployment`.

Input = text after the skill name + conversation context.

## Core Principles

1. **One next action.** At most one alternative; never a menu.
2. **State from files, not memory.** Read `project_context/` every run; chat history may be stale.
3. **Plain language.** Reader may be junior or non-technical. One sentence on why the step matters.
4. **Honest blockers.** Exit check fails → name it and what fills it.

## Workflow

### Phase 1: Read state

Read, when present:

1. `project_context/maturity.yml` — `stage`, `target_level`, `current_level`, `skipped_checks`
2. `project_context/tracker.md` — the **Checkpoint** (task in progress) first, then open, in-progress, and blocked work items
3. Files the current stage's exit check depends on ([Stage Machine](../PLAYBOOK.md#project-stage-machine))

`project_context/` missing → answer from `git status`, the diff, recent commits, and open TODOs: what looks done, what is left, one next step. Then ask once whether to save the project's state ([how](../PLAYBOOK.md#without-project-context-files)): **kickoff** (empty repo) or **adopt** (code exists). Folder there but no `maturity.yml` (Quick adoption) → use the Checkpoint and work items, skip the stage checks, and offer full **adopt** only when the user asks about stage or readiness.

**Unfinished work first.** Checkpoint names a task, a tracker row is `in-progress`, or a plan's **Resume** line shows a next step → next action = finish it with the row's **Owner skill** (`execute` for plan units), before checking stage exits. Confirm Done items have proof. Read Checkpoint / plan **Findings** and **Errors**; do not retry an approach already in **Errors**. List `blocked` rows for the user; never retry them.

**Refresh stale context.** After unfinished work, if `maturity.yml` has no `checks_fitted: true` and the project shape is known, next action is **maturity-gate** to fit the checks. If `security.md` role columns are still the template columns and `product.md` names the roles, next action is **security-review** to rewrite those columns. Do this before advancing a stage.

### Phase 2: Check the current stage's exit criteria

- A section that says `n/a — <reason>` counts as filled. Route to **db-schema**, **api-design**, or **ai-features** only when that part exists and its section is still empty.
- **Met** → update `stage` and `stage_name` in `maturity.yml` and say so. Stack changed → recommend **skill-scout**. A lesson came up → **learn**. Neither → just go on.
- **Not met** → next action fills the gap.

Stages 2–5 are per slice ([MVP path](../PLAYBOOK.md#mvp-path)): next action = the next open slice, not paperwork for later ones. Several stages met → advance them together and say what was checked.

### Phase 3: Report

```markdown
## Where we are
Stage [n] — [name]. Target: [target_level]. Current maturity: [current_level].

## In progress (from the Checkpoint; omit if Task: none)
[Task] — done: [n of m steps]; next: [exact step]; blocked: [reason or none]

## Next action
[One sentence: what to do.] → run **[skill]**
Why: [one sentence]

## Open items
- [blocked or in-progress tracker units, max 5]
- [skipped checks recorded as risks, if any]
```

## Cross-Skill Routing

| Skill | When |
|---|---|
| **kickoff** | Stages 0–1, new project (creates `project_context/` from its bundled templates) |
| **adopt** | Stage 0, existing code |
| **skill-scout** | Stage 0, or stack changed |
| **brainstorm** | Stage 1 — problem or users unclear |
| **feature-design** | Stage 2 — next slice has no acceptance criteria |
| **architecture** / **db-schema** / **api-design** / **security-review** / **ai-features** | Stage 3 — matching section of `architecture.md`, `data.md`, or `security.md` unfilled |
| **plan** | Stage 4 — a large or high-risk slice without a plan |
| **execute** | Stage 5 — plan units in `todo` |
| **verify** → **quality-gate** | Stage 6 — units done, proofs or static checks not run |
| **maturity-gate** | Stage 7 — score readiness against target |
| `/deployment` | Stage 8 — user runs release checklist |
| **learn** / **compound** | Stage 9 — capture verified lessons |

## Anti-Patterns

- Listing every skill instead of one next action
- Advancing the stage without checking exit criteria in the files
- Doing the work instead of pointing to the owning skill
