---
name: tech-debt
description: >
  Load when identifying, categorizing, or prioritizing technical debt in a codebase.
  Triggers on: "tech debt", "the codebase is messy", "code health", "legacy code", "hard to maintain",
  "this doesn't scale", "what should we clean up", "codebase health".
  Do NOT use for: refactoring a specific known piece of code — use refactor instead.
---

# Tech Debt

Inventory and prioritize debt across modules. Never execute a refactor here.

## Phase 0: Routing Gate

Announce `Active skill: <name> — <one-line goal>`. Different skill fits → stop, name it, hand off. Outage → user runs `/incident-response`; release readiness → `/deployment`. Read [GLOBAL.md](../GLOBAL.md) if not in context.

- User names specific code or one module to restructure → **refactor**.

## Rules

1. State cost as interest: slower features, bugs, onboarding, outages.
2. Categorize every item; prioritize by impact × effort.
3. Cite file paths, not vague "messy."
4. Each item names a next skill (**refactor**, **testing-strategy**, **architecture**).

| Type | Examples |
|------|----------|
| **Code** | Duplication, god classes, dead code |
| **Test** | Missing coverage on critical paths, flaky suite |
| **Architecture** | Wrong boundaries, circular deps |
| **Dependency** | Outdated libs, CVEs, abandoned packages |
| **Documentation** | Undocumented invariants, stale README |
| **Operational** | Manual deploys, missing runbooks |

## Workflow

### Phase 1: Scan

Read hot paths (recent churn, incident-prone areas, onboarding docs). Grep TODO/FIXME/HACK if useful. Note team constraints (deadlines, staffing).

### Phase 2: Register

| ID | Item | Category | Impact | Effort | Evidence | Suggested action |
|----|------|----------|--------|--------|----------|------------------|
| TD-1 | ... | ... | H/M/L | S/M/L | path:line | refactor / test / ADR |

### Phase 3: Prioritize

Recommend **now / next quarter / defer** with rationale. Offer to start the top item via **plan**, **refactor**, **testing-strategy**, or **architecture**.

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **plan** | Item needs sequencing |
| **dead-code** | Unused files, exports, deps, stale flags |
| **refactor** | Single item ready |
| **testing-strategy** | Missing/flaky tests |
| **architecture** | Wrong boundaries |
| **improvement** | UX/DX polish on working feature |
| **security-review** | Security/CVE debt |
| **dependency-upgrade** | Outdated or vulnerable packages |

## Anti-Patterns

- Unprioritized debt list
- Rewriting everything
- Calling style preferences "debt" without maintenance cost
