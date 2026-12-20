---
name: documentation
description: >
  Load when updating README, API docs, ADRs, changelogs, or inline docs after features or decisions.
  Triggers on: "update the docs", "document this", "write README", "API documentation", "changelog",
  "document the API", "add ADR", "docs are out of date", "document what we shipped".
  Do NOT use for: product spec before build — use feature-design. Do NOT use for: postmortem learnings — use compound.
---

# Documentation

Keep user- and maintainer-facing docs accurate: why decisions were made, how to use what shipped. Use only when the user or lifecycle explicitly asks. Follow [GLOBAL.md](../GLOBAL.md) (read it if not in context).

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`.
2. Another skill fits → stop, name it, hand off. New product behavior → **feature-design**. Debug/incident lesson → **compound**. ADR only → **architecture** may have written it; this skill updates or extends docs. Agent "documenting while coding" or trivial one-line code → inline docstrings per [GLOBAL.md — Code](../GLOBAL.md#code).
3. Production outage → user runs `/incident-response`. Release readiness → `/deployment`.

Target = text after the skill name + conversation context.

## Core Principles

1. **Why, not just what**, especially in ADRs and non-obvious behavior.
2. **Match repo conventions:** same doc locations and formats.
3. **Minimal diff:** update only affected sections; never rewrite a README when one section changed.
4. **Verify against code:** docs match actual endpoints, flags, config.
5. **No speculative docs:** never document unshipped or aspirational features.
6. **No drive-by docs:** never create or rewrite README/docs during normal **execute** / **backend** work.

## Workflow

### Phase 1: Discover

1. Find existing docs: `README.md`, `docs/`, OpenAPI/Swagger, inline JSDoc/docstrings, CHANGELOG.
2. Read the code change or plan/spec being documented.
3. List what is outdated or missing.

### Phase 2: Update

| Doc type | Typical location | When |
|---|---|---|
| README | repo root | Setup, commands, high-level behavior |
| API | OpenAPI, `docs/api/`, route comments | Endpoints, request/response changed |
| ADR | `docs/architecture/` | Decision made (may overlap **architecture**) |
| CHANGELOG | `CHANGELOG.md` | User-visible release notes |
| Inline | Functions, modules | Public API surface |

### Phase 3: Verify

- Links resolve; examples match current CLI/API
- No secrets in docs
- Cross-link spec (`docs/features/`) or plan (`docs/plans/`) when relevant

## Cross-Skill Routing

| Skill | When |
|---|---|
| **explore** | Code must be understood first |
| **architecture** | New ADR needed before doc polish |
| **api-design** | Contract doc should match designed API |
| **compound** | Lesson doc vs user-facing doc |
| **execute** | Docs deferred to end of plan |

## Anti-Patterns

- Hand-duplicating auto-generated API docs
- New README or markdown file per feature when a section update suffices
