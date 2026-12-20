---
name: dependency-upgrade
description: >
  Load when adding, upgrading, removing, or auditing third-party dependencies.
  Triggers on: "upgrade this package", "bump versions", "outdated dependencies", "CVE", "vulnerability
  in package", "npm audit", "pip upgrade", "update React", "lockfile conflict", "add a library",
  "which package should we use", "deprecation warning after update".
  Do NOT use for: repo-wide debt inventory — use tech-debt. Do NOT use for: app code vulnerabilities — use security-review.
---

# Dependency Upgrade

Add, upgrade, or remove **third-party dependencies**: changelog-driven, one risk at a time, proven by the project's tests.

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`. Rules: [GLOBAL.md](../GLOBAL.md).
2. Request fits another skill → stop, name it, hand off.
3. Production outage → user runs `/incident-response`. Release readiness → `/deployment`.
4. Vulnerability in **our** code → **security-review**. Repo cleanup → **tech-debt**. Build broken for non-dependency reasons, or app logic is the problem → **debug**.

## Core Principles

1. **Read the changelog** between current and target versions. Never assume semver is honest.
2. **One major at a time:** batch patch/minor bumps; each major gets its own change and test run. Never upgrade everything in one commit.
3. **New dependency = last resort:** stdlib? existing dep? 20 lines of own code? Then check maintenance (last release, open issues, download trend) and license.
4. **Lockfile:** manifest + lockfile change together (one commit, when the user asks for it). Regenerate, never hand-edit. Project's package manager only.
5. **Scope CVEs:** confirm the vulnerable path is reachable before calling it urgent (not every CVE is SEV1). Still bump.
6. **Verify every step:** full tests + build + typecheck. Tests thin → smoke the affected surface.

**Input:** text after the skill name plus conversation context.
Empty → ask: "Which package (or audit scope) — and is this a routine bump, a CVE fix, or a new library decision?"

## Workflow

### Phase 1: Assess

1. Detect package manager, manifest(s), workspace/monorepo layout.
2. Current vs target version; read changelog and migration guide (web research when not local).
3. Grep for usage of changed/removed APIs.
4. Classify: **patch/minor (low)** | **major (breaking)** | **CVE (urgent)**.

### Phase 2: Plan the bump

| Package | From → To | Breaking changes affecting us | Action |
|---------|-----------|-------------------------------|--------|

Major → list each breaking change with its `file:line`. Multi-file migration → **plan**.

### Phase 3: Execute & verify

1. Bump via the package manager (correct workspace flags). Never `npm audit fix --force` (or equivalent) without reading what it changes.
2. Apply code migrations per the official guide, smallest diff.
3. Run: install (clean lockfile), build, typecheck, full tests.
4. Check runtime deprecation warnings in dev output.
5. Report with the Output template.

## Output

```markdown
## Dependency change: [scope]
**Bumped:** pkg a.b.c → x.y.z (+ lockfile)
**Code migrations:** [files or "none"]
**Verified:** [commands + result]
**Risk:** [Low/Med/High + why]
**Deferred:** [majors or optional bumps left out, with reason]
```

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **security-review** | Assessing exploitability of a CVE in context |
| **plan** | Major upgrade needs multi-step migration |
| **debug** | Post-upgrade failures with unclear cause |
| **testing-strategy** | Coverage too thin to trust an upgrade |
| `/deployment` | Upgrade ships; env parity check (runtime versions) |
| **compound** | Painful migration worth documenting |

## Anti-Patterns

- Upgrading everything in one commit
- Hand-editing lockfiles
- Adding a package the stdlib or an existing dep covers
