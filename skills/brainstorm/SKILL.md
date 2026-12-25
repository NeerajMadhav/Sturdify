---
name: brainstorm
description: >
  Explore ideas and compare directions before anything is decided. Triggers on: "what if we", "not sure where to start", "what are the options", "brainstorm", "let's think through". Do NOT use for: work already decided (feature-design, plan).
---

# Brainstorm

Explore **what** to do and **which direction** before any spec or code. Output clarity and options. Never write implementation code.

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`. Rules: [GLOBAL.md](../GLOBAL.md).
2. Request fits another skill → stop, name it, hand off.
3. Production outage → user runs `/incident-response`. Release readiness → `/deployment`.
4. User already decided what to build → **feature-design** or implement directly. Dev bug or pasted errors → **debug**.

## Core Principles

1. **Thinking partner, not interviewer:** propose alternatives, challenge assumptions, name trade-offs.
2. **Right-size:** small decision → short comparison. Ambiguous work → deeper exploration. Requirements already clear → keep it short.
3. **Product before implementation:** behavior, scope, success criteria. File paths and APIs come later.
4. **YAGNI:** prefer the smallest option that delivers meaningful value.

5. **Check facts before they decide.** An option that rests on a current fact (price, limit, licence, a product's existence) → look it up ([Research](../PLAYBOOK.md#part-4-research)) and cite it.

**Input:** text after the skill name plus conversation context.
Empty → ask: "What would you like to explore? Describe the problem, idea, or decision in a sentence or two."

## Workflow

### Phase 1: Orient

1. Read project guidance (`README.md`, `AGENTS.md`, and any agent rules files in the repo).
2. Find similar or adjacent features and constraints.
3. Classify scope: lightweight / standard / deep.

### Phase 2: Explore

Ask one question at a time. Typical topics:

| Topic | Purpose |
|-------|---------|
| Problem & outcome | Why this matters |
| Constraints | Time, tech, team, compliance |
| Options | 2–3 concrete approaches with pros/cons/risks |
| Non-goals | What we are explicitly not doing |
| Success criteria | How we know a direction is right |

User vague → propose 2–3 directions and ask which to pursue.

### Phase 3: Synthesize

- Recommended direction (or open decision)
- Key trade-offs
- Open questions (blocking vs deferred)
- Next step: refine, **feature-design**, **plan**, **architecture**, or stop
- Direction is high-stakes and hard to reverse → offer the [council](../architecture/SKILL.md#phase-2-options) before committing

Decisions durable enough to hand off → optionally write `docs/brainstorms/YYYY-MM-DD-<topic>.md`.

## Cross-Skill Routing

| Next step | When |
|-----------|------|
| **feature-design** | Direction chosen; need a spec |
| **plan** | Direction and spec exist; need task breakdown |
| **architecture** | Cross-system or tech choice still open |
| **improvement** | Polishing existing behavior, not greenfield |
| **debug** | User pasted errors — not exploration |

## Anti-Patterns

- Implementation code
- Long brainstorm when requirements are clear
- No named trade-offs
