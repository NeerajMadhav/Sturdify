---
name: compound
description: >
  Load when capturing a solved problem, non-obvious fix, or repeatable pattern for future sessions.
  Triggers on: "document this solution", "write up this fix", "save for next time",
  "write this up", "compound", "what did we learn", "add to solutions", after a non-trivial debug or incident.
  Do NOT use for: trivial typos or one-line fixes with no reusable lesson.
---

# Compound

Capture **durable learnings** as a searchable solution doc, not code: surprising root cause, framework quirk, operational playbook, repeated pattern. Follow [GLOBAL.md](../GLOBAL.md) (read it if not in context).

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`.
2. Another skill fits → stop, name it, hand off:
   - Problem not yet solved → **debug** or **incident-response** first
   - Product spec → **feature-design**
   - Lesson fits one sentence → **learn**
   - Trivial fix, no generalizable insight → skip silently; create no doc
3. Production outage → user runs `/incident-response`. Release readiness → `/deployment`.

Input = text after the skill name + conversation context.

## Core Principles

1. **One insight per doc.**
2. **Searchable title:** symptom + area (e.g. "N+1 on orders list API").
3. **Evidence:** link repo paths, errors, or metrics.
4. **Actionable:** reader knows what to check or do next time; always a concrete prevention step.
5. **Short:** one screen; detail in linked files.

## Workflow

### Phase 1: Extract the lesson

Capture from the conversation or input:

- **Symptom** — what people saw
- **Root cause** — why (file:line if applicable)
- **Fix** — what changed
- **Prevention** — test, monitor, or pattern to avoid recurrence

Not generalizable → skip.

### Phase 2: Write solution doc

**Path:** `docs/solutions/YYYY-MM-DD-<kebab-slug>.md` (create `docs/solutions/` if missing).

```markdown
---
title: [Short descriptive title]
tags: [area, stack, symptom-keyword]
created: YYYY-MM-DD
---

# [Title]

## Symptom
[What failed or surprised]

## Root cause
[Why — with repo references]

## Fix
[What we did]

## Prevention
[Tests, alerts, code pattern, or checklist item]

## Related
- [Spec, plan, PR, or incident doc paths]
```

### Phase 3: Confirm

1. State the saved path.
2. Hand to **learn** to add a one-line pointer to the doc in `project_context/learnings.md`.
3. Learning affects ops → optionally suggest updating `README` or the runbook.

## Cross-Skill Routing

| Skill | When |
|---|---|
| **debug** | Root cause not confirmed |
| `/incident-response` | Incident timeline feeds the doc |
| **testing-strategy** | Prevention is a missing test |
| **documentation** | User-facing doc update — not inline module headers (those are **backend** / GLOBAL) |
| **tech-debt** | Pattern appears in 3+ places |

## Anti-Patterns

- Documenting every small fix
- Duplicating content already in commit message only
