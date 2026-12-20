---
name: dead-code
description: >
  Load when finding, safely removing, or preventing dead code: unused files, exports, functions, dependencies,
  unreachable branches, commented-out code, stale feature flags, unused config or endpoints.
  Triggers on: "dead code", "unused code", "unused exports", "unused dependencies", "clean up unused", "knip",
  "vulture", "remove old code", "is this still used", "bloated repo", adopt or tech-debt found unused code.
  Do NOT use for: restructuring live code — use refactor; repo-wide prioritization of all debt — use tech-debt.
---

# Dead Code

Find unreached code, prove it unused, remove it in safe batches, gate CI against new dead code.

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`. Rules: [GLOBAL.md](../GLOBAL.md).
2. Request fits another skill → stop, name it, hand off.
3. Production outage → user runs `/incident-response`. Release readiness → `/deployment`.
4. Code used but messy → **refactor**. Unused DB columns/tables → **db-schema** expand/contract, never a direct drop.

## Core Principles

1. **Tools find, evidence decides:** a report is a suspect list. Delete only after ruling out dynamic use.
2. **Never weaken the check:** no blanket ignores or broad ignore globs. Each exception is specific with a one-line reason.
3. **Baseline, then ratchet:** existing repo → record today's findings, fail CI only on new ones, burn the baseline down.
4. **Public surfaces** (endpoints, exported library APIs, events, columns): measure usage, announce, then remove.

**Input:** text after the skill name plus conversation context.

## Workflow

### Phase 1: Detect

Use the repo's tool. None → propose the stack's standard tool (ask before adding a dependency):

| Stack | Files / exports / symbols | Dependencies | Compiler / linter flags |
|-------|---------------------------|--------------|-------------------------|
| JS / TS | Knip (`npx knip`; `--production` for shipped code only) | Knip | TS `noUnusedLocals`, `noUnusedParameters`; ESLint `no-unused-vars` |
| Python | Vulture (`--min-confidence 80`) | deptry (run inside the project environment) | Ruff `F401`, `F841` |
| Go | `deadcode` (golang.org/x/tools), staticcheck `U1000` | `go mod tidy` diff | `go vet` |
| Rust | compiler `dead_code` warnings | cargo-machete | `#![deny(dead_code)]` in CI |
| Other | IDE/SonarQube unused-code rules | ecosystem audit | compiler unused warnings |

Also find: commented-out blocks, flags fully rolled out or off for 30+ days, env vars no code reads, routes with no traffic in logs, unreferenced assets.

### Phase 2: Verify each finding

Assume false positive until checked against:

- Framework entry points: routes, pages, decorators, DI containers, CLI commands, jobs/tasks, test fixtures, plugins loaded from config
- String/reflection use: grep the name as a string, dynamic imports, serializers, templates
- External callers: public packages, webhooks, mobile clients, other services, scheduled jobs
- Runtime evidence (endpoints, flags): logs, metrics, or coverage over a normal traffic period

Classify: **delete** (proven unused), **keep + specific ignore with reason** (dynamic use), **deprecate** (public surface).

### Phase 3: Remove safely

1. One kind per batch, in order: unused files → dependencies → exports → functions and variables → commented-out code → stale flags.
2. After each batch: full tests, type check, build. Propose one commit per batch stating what was removed and how it was verified; commit only when the user asks ([rule 10](../GLOBAL.md#core-rules)).
3. Public surfaces: add a usage log or metric, announce, remove after the agreed window. Columns via **db-schema** expand/contract.
4. Never delete applied migrations, intentionally checked-in generated code, or code under legal/audit retention.

### Phase 4: Prevent

1. Add the tool to CI via **quality-gate**; new findings fail the build. Existing repo → baseline (Knip `rules` warn → error per type or `--max-issues N`; Vulture reviewed whitelist file); lower it as batches land.
2. Enable the compiler/linter unused flags from the table.
3. Each feature flag gets an owner and removal date in `tracker.md`; cleanup is part of the rollout.
4. Delete what you replace in the same change ([GLOBAL — Code](../GLOBAL.md#code)).
5. Record the command in `project_context/ops.md` → Commands and gate status in MVP-7.

## Output

| Finding | Kind | Evidence it is unused | Action (delete / keep + reason / deprecate) | Batch |
|---------|------|------------------------|---------------------------------------------|-------|

Then: batches done, tests/build result per batch, baseline count before → after, CI gate status.

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **quality-gate** | Wire the dead-code check into CI |
| **refactor** | Code is used but tangled after removal |
| **db-schema** | Unused columns or tables |
| **api-design** | Deprecating a public endpoint or field |
| **tech-debt** | Dead code is one item among wider debt |
| **verify** | Proof that behavior is unchanged after a batch |

## Anti-Patterns

- Deleting everything a tool lists in one commit
- Commenting code out "just in case" (git history is the backup)
- Old and new implementations side by side after a finished migration
