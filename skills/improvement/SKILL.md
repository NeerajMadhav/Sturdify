---
name: improvement
description: >
  Load when the user wants to make something that already works better — quality, UX, DX, or structure.
  Triggers on: "improve this", "make this better", "any suggestions", "how can we do this better",
  "polish this", "this feels off", "general improvements", "UX could be better", "DX could be better".
  Do NOT use for: broken behavior — use debug. Do NOT use for new features — use feature-design.
  Do NOT use for: repo-wide tech debt inventory — use tech-debt. Do NOT use for: single-module cleanup — use refactor.
---

# Improvement

Make working software better (UX, clarity, DX, reliability polish) without new feature design.

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`. Read [GLOBAL.md](../GLOBAL.md) if not in context.
2. Request fits another skill → stop, name it, hand off. Production outage → `/incident-response`. Release readiness → `/deployment`.
3. Broken → **debug**. New capability → **feature-design**. Same behavior, better structure → **refactor**. Repo-wide debt → **tech-debt**.

Input: text after the skill name + context.

## Rules

1. Never regress core flows.
2. User-visible value first, unless DX is the ask.
3. Short list of small, high-impact, shippable changes.
4. Tie each suggestion to friction, errors, or maintenance cost.
5. Ask the user's priority.

## Workflow

### Phase 1: Understand current state

1. Read the code path end-to-end.
2. Note pain points: UX, errors, performance, readability, tests.
3. Confirm what "better" means (speed, simplicity, delight, maintainability).

### Phase 2: Recommend

| # | Improvement | Impact | Effort | Risk |
|---|-------------|--------|--------|------|
| 1 | ... | High/Med/Low | S/M/L | Low/Med/High |

Group as: **Quick wins** | **Worth doing** | **Defer**

### Phase 3: Execute (only if requested)

1. Implement chosen items only.
2. Run existing tests; add tests for changed behavior.
3. Deep structural → **refactor**. New scope → **feature-design**. Multi-step → **plan**.

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **debug** | Request masks a bug |
| **feature-design** | New capability |
| **plan** | Ordered multi-file work |
| **refactor** | Same behavior, better structure |
| **tech-debt** | Many areas to prioritize |
| **performance** | Slowness is the pain |
| **frontend** / **backend** | Implement chosen item |

## Anti-Patterns

- New features disguised as "improvement"
- Large rewrite without user buy-in
- Polish with no measurable benefit
