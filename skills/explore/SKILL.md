---
name: explore
description: >
  Load when the user wants to understand unfamiliar code — how the codebase works, where something
  lives, or how a flow executes. Triggers on: "how does this work", "where is X handled",
  "explain this code", "walk me through", "what does this file do", "find where", "onboard me",
  "understand the codebase", "trace this flow", "what calls this".
  Do NOT use for: making a technology decision — use architecture. Do NOT use for: writing docs — use documentation.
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
4. Mark unexplored areas. Never present a partial map as complete.
5. Input empty → ask: "What do you want to understand — a specific flow, a feature's location, or a general tour?"

## Workflow

### Phase 1: Orient

1. Read `README.md`, `AGENTS.md`/`CLAUDE.md`, top-level config (package manifest, entry scripts).
2. Map language(s), framework, entry points, folder roles.
3. Locate the target (grep names, routes, UI strings).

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
