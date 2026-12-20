---
name: learn
description: >
  Load to record what the agent learned about the user, team, client, or project so later work is better —
  automatically, without the user asking, whenever a preference is stated or corrected, or a verified lesson emerges.
  Triggers on: "remember this", "always do", "never do", "I prefer", "don't do that again", the user correcting the agent's output,
  a fix that disproved an assumption, end of a stage, learnings.md over its size limit.
  Do NOT use for: full write-ups of a solved bug — use compound for docs/solutions/.
---

# Learn

Maintain `project_context/preferences.md` (how the user wants work done) and `project_context/learnings.md` (verified project lessons).

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`. Read [GLOBAL.md](../GLOBAL.md) if not in context.
2. Request fits another skill → stop, name it, hand off. Production outage → `/incident-response`. Release readiness → `/deployment`.
3. Lesson needs a multi-paragraph write-up (root cause, evidence) → **compound**, then add a one-line pointer here.

Input: text after the skill name + context.

## Rules

1. One sentence per entry: what to do or avoid, and when.
2. Record only what changes future behavior: a stated/corrected preference, or a lesson verified by evidence (failed approach, disproved assumption, review finding).
3. Entry already covers it → edit it. New entry contradicts an old one → replace the old one.
4. Cite the source briefly (file, PR, date). Learnings are context, not rules: check the code before relying on one.
5. Record silently; mention it in one line at the end.

## Workflow

### Phase 1: Classify

| Signal | File | Section |
|--------|------|---------|
| User states or corrects how they want work done | `preferences.md` | Stack & tools / Code style / Process / Communication |
| Verified fact about this project's behavior, stack quirk, or failed approach | `learnings.md` | the matching area heading |
| Reusable across all projects (e.g. a general coding preference) | Record it in `preferences.md`, and suggest the user add it to their tool's user-level rules (Cursor User Rules, `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`) |

### Phase 2: Write

Format: `- YYYY-MM-DD — <one sentence>. (<source>)`

Good: `- 2026-12-08 — Run migrations through prisma migrate, never db push; db push dropped the audit table once. (PR #42)`
Bad: `- Be careful with the database.`

### Phase 3: Compact when over the limit

Trigger: `learnings.md` > **350 lines** or `preferences.md` > 150.

1. **First** copy the full file to `project_context/learnings-archive/YYYY-MM-DD-learnings.md` (or `YYYY-MM-DD-preferences.md`). No archive → delete nothing.
2. Merge same-meaning entries; keep every distinct condition and consequence.
3. Drop entries now enforced by a test, lint rule, or constraint, or no longer true — check the code first.
4. Keep each survivor's date and source.
5. Target ~half the limit. Add at the top: `Compacted YYYY-MM-DD from N to M lines; archive: <path>`.

### Phase 4: Report

Last line of the reply: `Learned: <entry>` (or `Compacted learnings: N → M lines`).

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **compound** | Needs a full solution doc; link it here |
| **quality-gate** | Repeated lesson → enforced check |
| **guide** | Stage end — learning review |

## Anti-Patterns

- Paragraph entries, or vague ones with no condition
- Recording guesses as learnings
- Compacting without archiving first
- Treating a learning as policy without checking the code
