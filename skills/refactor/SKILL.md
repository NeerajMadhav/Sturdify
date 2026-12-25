---
name: refactor
description: >
  Load when the user wants to improve code structure without changing behavior.
  Triggers on: "refactor this", "clean this up", "too much duplication", "this is messy",
  "consolidate this", "improve the structure", "make this cleaner".
  Do NOT use for: fixing bugs — use debug. Do NOT use for adding features — use feature-design.
---

# Refactor

Improve structure **without changing observable behavior**. Preserve all contracts and tests.

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`. Rules: [GLOBAL.md](../GLOBAL.md).
2. Request fits another skill → stop, name it, hand off.
3. Production outage → user runs `/incident-response`. Release readiness → `/deployment`.
4. Behavior wrong → **debug**. Adding capability → **feature-design**. Repo-wide debt inventory → **tech-debt**.

## Core Principles

1. **Same inputs → same outputs.** Tests green before and after.
2. **One refactor at a time,** in commit-friendly chunks.
3. **Extract, don't rewrite:** move and rename over wholesale replacement.
4. **Look native:** follow [GLOBAL — Code](../GLOBAL.md#code).
5. **Delete over add:** remove duplication. No new abstraction unless it pays for itself.

**Input:** text after the skill name plus conversation context.

## Workflow

### Phase 1: Understand

1. Read the target code and all callers.
2. Identify the tests covering it.
3. Run them. Confirm a green baseline.

### Phase 2: Plan

State: smell (duplication, long function, wrong layer, etc.), proposed change, files touched, risk (Low | Medium | High). Medium/High → give the rollback path.

### Phase 3: Execute

1. Coverage thin → add or tighten tests first (characterization tests OK).
2. Refactor in minimal diffs.
3. File responsibility changed → update the **file header** paragraph. Signatures or behavior boundaries shifted → refresh one-line docstrings and why-comments that no longer match.
4. Re-run tests after each logical step.
5. No drive-by features, unrelated cleanup, or new files unless splitting is the goal.

### Phase 4: Verify

- All tests pass.
- No public API changes unless explicitly requested.
- Summarize before/after structure.

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **debug** | Tests fail — behavior may be broken |
| **testing-strategy** | Coverage too thin to refactor safely |
| **code-review** | Large refactor ready for review |
| **tech-debt** | Refactor is one item from a debt backlog |

## Anti-Patterns

- Refactor + feature in one change
- New abstraction for one call site
- Refactoring without tests on risky paths
