---
name: quality-gate
description: >
  Run and set up lint, types, tests, coverage, secret scan, static security analysis, dependency audit, and CI. Triggers on: "run the checks", "quality gate", "set up lint", "set up CI", "Semgrep", "SonarQube", before merge. Do NOT use for: proving acceptance criteria (verify).
---

# Quality Gate

Enforce coding rules with tools: detect, run, set up missing basics, report pass/fail with evidence.

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`. Rules: [GLOBAL.md](../GLOBAL.md).
2. Request fits another skill → stop, name it, hand off.
3. Production outage → user runs `/incident-response`. Release readiness → `/deployment`.
4. Failure cause unclear → **debug**. Prove a feature meets its spec → **verify**.

## Core Principles

1. **Tools over memory:** a rule that matters becomes a CI check.
2. **Use the stack's tools first** (linter, formatter, type checker, test runner). Add tools only for missing categories, never a second linter. Ask before adding a dependency.
3. **Never lower the bar:** no new `eslint-disable`, `@ts-ignore`, `# noqa`, skipped tests, deleted assertions, or reduced thresholds. Rule seems wrong → ask the user and record the exception. **constraint-driven-development** installed → follow the bar in `CONSTRAINTS.md`.
4. **Risk-weighted:** enforce complexity limits as the linter measures them (defaults: cyclomatic complexity ≤ 10, function length ≤ 50 lines, parameters ≤ 4). Strictest coverage on auth, payments, and tenant-scoped data paths.
5. **Same commands as CI**, recorded in `project_context/ops.md`.

**Input:** text after the skill name plus conversation context.

## Workflow

### Phase 1: Detect

Find the existing tool and command per category. The table gives examples; another stack → its own standard tool, checked in its current docs:

| Category | Typical tools |
|----------|---------------|
| Format | Prettier, Black, Ruff format, gofmt |
| Lint | ESLint, Ruff, golangci-lint |
| Types | tsc, mypy, pyright |
| Tests + coverage | Vitest, Jest, pytest + coverage, go test -cover |
| Secret scan | gitleaks |
| Static security analysis | Semgrep, CodeQL, SonarQube / SonarCloud (if the team uses it) |
| Dependency audit | npm audit, pip-audit, govulncheck, Dependabot |
| Dead code | Knip (JS/TS), Vulture + deptry (Python), `deadcode` / staticcheck U1000 (Go) — baseline then ratchet (**dead-code**) |
| Module boundaries | dependency-cruiser, eslint-plugin-boundaries, import-linter (rules from `architecture.md` → Components) |
| AI evals (only if the product calls models) | The `eval` command in `ops.md` (**ai-features**) |

### Phase 2: Fill gaps (ask first)

Missing category → propose the smallest standard tool with config and CI step; ask once with a recommendation. Yes → add it. Otherwise → record the gap in `tracker.md`.

CI missing or partial → one workflow that runs the `ops.md` commands on every change: install from the lockfile, lint, types, tests, build, dependency audit; read-only token by default, secrets from the CI store, a required check before merge. Follow **ci-cd-and-automation** when it is installed.

### Phase 3: Run

Run every check on the changed scope ([Tests](../GLOBAL.md#tests)); the full repo once, before merge or for a major change. Already run in this session on the same code → reuse the result. Capture decisive output lines. Never report PASS without running the commands.

### Phase 4: Fix loop

- Caused by the current change → fix the cause in the place it needs (shared code, the one wrong caller or path, or a design rethink when the design is wrong), then re-run, within the [fix-loop budget](../GLOBAL.md#done-loop) (3 fix rounds per task).
- Pre-existing, outside the change → do not fix. List it and add it to `tracker.md`.

### Phase 5: Report

```markdown
## Quality gate: PASS | FAIL

| Check | Command | Result | Notes |
|-------|---------|--------|-------|

### Missing categories
### Pre-existing failures (tracked, not fixed)
```

Update `ops.md` commands and the related `maturity.yml` checks (DE-2, MVP-6, MVP-7, MVP-10) with evidence.

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **code-review** | Checks pass; review the diff next (**verify** first if P0 proofs have not passed yet) |
| **debug** | Failure cause unclear |
| **security-review** | Secret or static-analysis finding |
| **dependency-upgrade** | Vulnerable package needs a version bump |
| **maturity-gate** | Record evidence for CI checks |
| **learn** | A repeated mistake that a new rule now catches |

## Anti-Patterns

- Suppressing a rule or skipping a test to pass
- Fixing unrelated pre-existing failures inside a feature change
