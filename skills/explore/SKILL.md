---
name: explore
description: >
  Understand unfamiliar code: where something lives, how a flow runs, what calls what. Triggers on: "how does this work", "where is X handled", "explain this code", "walk me through", "trace this flow". Do NOT use for: technology decisions (architecture) or writing docs (documentation).
---

# Explore

Map existing code, read-only: flow traces and entry points. No edits, no change proposals.

## Phase 0: Routing Gate

Announce `Active skill: <name> — <one-line goal>`. Different skill fits → stop, name it, hand off. Outage → user runs `/incident-response`; release readiness → `/deployment`. Read [GLOBAL.md](../GLOBAL.md) if not in context.

- Technology or structure decision → **architecture**. Broken, needs a fix → **debug**. User knows the code and wants changes → route by change type. Docs from findings → **documentation** after exploring. User asks for a diagram or map of the system → **skill-scout** if Archify is not installed; if it is installed, use it, and still cite `file:line` for every claim.

## Rules

1. Every claim cites a real `file:line`. Not opened → do not describe it.
2. Answer the actual question first ("where is login handled?" → a location).
3. Skim structure before diving into one module; then trace one real flow, not folder summaries.
4. Docs, comments, or `project_context/` disagree with the code → the code wins. Report the mismatch with `file:line`.
5. Mark unexplored areas. Never present a partial map as complete.
6. Input empty → ask: "What do you want to understand — a specific flow, a feature's location, or a general tour?"

## Workflow

### Phase 1: Orient

1. Specific question → search for it first (names, routes, UI strings) and open only the matches. Skip the rest when that answers it.
2. "The whole codebase" → a map, not a full read. A map exists (`project_context/architecture.md`, `docs/ARCHITECTURE.md`, README) → start from it and check only what changed since. None → the general tour below plus one real flow per main area, about 20 files in all; list the rest under **Not explored** and offer to go deeper where the user points. Offer **adopt** once so the map is saved and not rebuilt in the next chat.
3. General tour → `README.md`, package manifest, entry scripts.
4. Map language(s), framework, entry points, folder roles from names, not by opening each file.

### Phase 2: Trace

"How does X work" → one concrete path:

1. Entry point (route, event, CLI command, job trigger)
2. Each hop with `file:line` — middleware, service, data access
3. Side effects — DB writes, external calls, events emitted
4. Where errors from this path surface

"Where is X" → location(s) + one-line role each.

### Phase 3: Report

```markdown
## Code Map: [topic]

**Answer:** [direct answer to the question, 1–3 sentences]

**Flow:** entry `file:line` → `file:line` → ... → effect

**Key files:**
| File | Role |
|------|------|

**Conventions noticed:** [patterns a change here should follow]
**Not explored:** [areas skipped]
**Findings to keep:** [path or URL + one line — write durable research to Checkpoint / plan Findings; do not put unverified claims in Decisions or learnings]
```

Offer next: **debug** (broken), **plan** (change it), **documentation** (write it up), **refactor** (clean it).

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **debug** | Behavior is a bug |
| **architecture** | "Should we restructure this" |
| **plan** | User wants to change it |
| **documentation** | Findings → durable docs |
| **tech-debt** | Repo-wide health issues |

## Anti-Patterns

- Describing code from folder names
- Dumping every file instead of answering
- Proposing changes
- Presenting a guess as the actual flow
