---
name: execute
description: >
  Build an existing plan unit by unit, proving each before the next. Triggers on: "execute the plan", "implement the plan", "work through the plan", "run unit 1", "continue the plan". Do NOT use for: writing the plan (plan) or a one-file change (backend, frontend).
---

# Execute

Implement an existing **plan** one unit at a time, with a verify gate between units.

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`. Rules: [GLOBAL.md](../GLOBAL.md).
2. Request fits another skill → stop, name it, hand off.
3. Production outage → user runs `/incident-response`. Release readiness → `/deployment`.
4. No plan, or planning still needed → **plan**. One obvious one-file change → **backend** / **frontend**. Product scope unclear → **feature-design**.

**Input:** text after the skill name plus conversation context. Empty → the given path, else the newest `docs/plans/*.md`.

## Workflow

### Phase 1: Load plan

1. Read the plan. List units (U1, U2, …) and prerequisites.
2. **Resume first:** read the tracker **Checkpoint** and the plan's **Progress** / **Resume** line. Confirm "done" items against the code and git status (it can be stale). Unit in progress → finish it from the noted step before any new unit.
3. Set the plan's `status: in-progress`. Point the tracker Checkpoint at the plan.
4. No unit in progress → start the first `todo` unit.
5. Prerequisites unmet → stop and name the blockers.

### Phase 1b: Who does what

Build and prove each unit **inline** by default: write it, run its Verify command. A subagent re-reads everything, so delegate only when [it pays](../PLAYBOOK.md#part-5-subagents-and-models): independent units in parallel (`implementer`), or proofs with very long output (`verifier`).

**Reviews run once, after the last unit, on the full diff**, and only the ones the change triggers. Exception: a unit with a migration, auth, tenant data, or payments is reviewed before the next unit builds on it.

| Trigger | Subagent | Gate to continue |
|---------|----------|------------------|
| Before the first unit: new module, service, data store, queue, integration, or AI feature | `architect` | `sound`, or `sound with changes` once the plan is updated |
| New or redesigned screens | `ui-reviewer` | No blocker findings |
| Migrations, models, indexes, hot queries | `data-reviewer` | `safe`, or `safe with fixes` once applied |
| Auth, tenant data, payments, uploads, secrets, AI tools | `security-auditor` | `pass` or `pass with hardening` (medium/low go to the tracker) |
| Prompts, model config, retrieval, tools, guardrails | `evaluator` | PASS against baseline |
| Every multi-unit plan | `reviewer` | `approve`, or `approve with minor fixes` once applied |

- Triggered reviews may run in parallel. No subagents → do them inline.
- Checkers must not change files. Compare `git status --porcelain` before and after; a difference → show it, undo only the checker's change, and treat the result as INCONCLUSIVE.
- A subagent's report is a claim. Check its decisive line before you build on it.
- INCONCLUSIVE (e.g. sandbox blocked a command) → run that check inline. Never counts as a pass.

**Iteration and fallback:**

1. Gate fails, clear cause → findings back to `implementer` (same agent ID when possible).
2. Cause unclear, or same failure repeats → `debugger`, then back to step 2 (Prove).
   **Budget:** execute owns the [fix-loop budget](../GLOBAL.md#done-loop) for the unit — 3 rounds total, counting implementer and debugger passes. Delegated agents do not run nested loops beyond the implementer's 2 local attempts.
3. Subagent errors or returns nothing useful → retry once with more context. Fails again → do the step inline.
4. Still failing after the limits → `BLOCKED`: stop the unit, mark it `blocked (reason)` in the tracker with evidence, ask the user how to proceed with a recommended option. Never mark it done.

**Checkpoint after every unit** and before stopping ([Checkpoints](../PLAYBOOK.md#checkpoints)); the next session may be another tool:
1. Update the unit's status in `tracker.md`.
2. Tick the unit in the plan's **Progress** only after its Verify proof passed. A checked plan is not a PASS.
3. Update the plan's **Resume** line (`U3 next; U2 done, AC-F3-4 proven`).
4. On a failed verify or fix attempt: append a row to the plan's **Errors encountered** (and the Checkpoint **Errors**): error, attempt number, resolution or "still open". Do not retry the same approach unchanged.
5. Durable research that is not yet a decision → plan **Findings** or Checkpoint **Findings** (path or URL + one line). Verified lessons → **learn**.
6. All units done → point the Checkpoint at Phase 4 step 1. Set `status: done` and clear the Checkpoint only after Phase 4 finishes.

### Phase 2: Execute one unit

1. State the unit goal, **Covers** AC ids, and files, in one or two lines.
2. Plan lists tests first → TDD: failing test → implement → test passes. Skip for trivial config-only units.
3. Edit the unit's files directly, step by step; no narration per step.
4. Write the unit's **Tests**.
5. Unit complete → run the plan's **Verify** step: this unit's tests, not the full suite ([Tests](../GLOBAL.md#tests)).
6. **AC self-audit:** each covered AC and whether its Proof passed.
7. Next unit only after verify passes.

Code per [GLOBAL — Code](../GLOBAL.md#code). New files only from the plan's **Files** list or with user approval; no README/scripts/docs unless the plan or user requires them. Route by surface: server → **backend**, UI → **frontend**, schema → **db-schema**, wiring → **integration**.

### Phase 3: Progress update

After each unit:

```markdown
## Plan progress: [plan filename]
- [x] U1: [name] — done
- [ ] U2: [name] — **you are here** (step 2a: ...)
- [ ] U3: ...
```

Ask: **Continue next unit** | **Pause** | **Re-plan** (**plan**). [Hands-off mode](../PLAYBOOK.md#hands-off-mode) → show the progress and continue without asking.

### Phase 4: Complete

All units done → in order, checkpointing after each step:

1. Missing P0 tests, or no smoke test on the critical path → add them (**testing-strategy**).
2. **One full run:** the whole test suite, lint, types, build, and any AC **Proof** the suite does not cover. This one run serves **verify** and **quality-gate**; do not repeat it per skill. VERIFIED is required before any merge recommendation.
3. The triggered reviews from Phase 1b, once, on the full diff. Fixes → re-run what they affect ([Tests](../GLOBAL.md#tests)).
4. Dead-code and security scans if the repo has them.
5. **documentation** — if API/behavior changed.
6. Recommend **`/deployment`** (user invokes). List env parity or CI test gaps as blockers.
7. **learn** (one-line lesson) or **compound** (reusable multi-step lesson).

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **plan** | Plan missing, stale, or units too large |
| **backend** / **frontend** / **db-schema** | Single-unit implementation detail |
| **debug** | Verify step fails |
| **verify** | All units done — AC proof gate |
| **observability** | New production path needs instrumentation |
| **quality-gate** | All units done — static checks before review |

## Anti-Patterns

- Several units without verify between them, or a new unit while one is `in-progress`
- Scope beyond the current unit
- Ignoring plan file order (migrations after handlers)
- Deploy handoff with P0 tests missing or CI not testing the deploy artifact
- Ticking Progress without Verify proof, or retrying a failed approach already in **Errors**
