---
name: skill-scout
description: >
  Find, install, and update agent skills for the stack; diagram the system. Use for: a new framework or database. Not for: editing the kit itself.
---

# Skill Scout

Match the project's skills to its stack. Install automatically when safe, ask when not, keep skills updated, log every change.

## Phase 0: Routing Gate

Announce `Active skill: <name> — <one-line goal>`. Different skill fits → stop, name it, hand off. Outage → user runs `/incident-response`; release readiness → `/deployment`. Read [GLOBAL.md](../GLOBAL.md) if not in context.

- Kit skill already covers the need → use it; no duplicate. The user names a skill → get it anyway, and say what it overlaps. Manifest entries are exempt (checklists the kit skill applies; GLOBAL "Kit skills own the workflow").
- Offline or `npx` unavailable → report it; continue without new skills.

## Rules

1. Policy lives in [manifest.json](manifest.json): trusted owners, minimum installs, blocked audit levels, core and stack-conditional skills.
2. Act unasked when the need is clear and the source passes policy.
3. Never pass `--bypass-audit`. HIGH or CRITICAL audit result blocks the install, even from a trusted owner. Second gate: the manifest `policy.scanner` (SkillSpector) when installed — a finding at a `block_severity` level blocks; any other non-`SAFE` or incomplete result → ask with the findings.
4. Skills run with full agent permissions. Unknown authors always need the user's yes.
5. Install a needed skill only when missing from this install's skill folders: project install → project folders (a home copy does not cover teammates), global → home folders. Already present → leave it. Refresh only when asked ([Phase 5](#phase-5-update)).
6. Log each install, update, or block in `project_context/ops.md` → **Agent skills**.

## Workflow

### Phase 1: Detect the stack

Read every dependency file in the repo (a monorepo has several): the kinds in [manifest.json](manifest.json) `stack_files`, any other the project uses, and Docker and CI files. Build a signal list (e.g. `react`, `next`, `postgres`).

### Phase 2: Match

1. Missing **core** manifest skills → install set. On a project install, skip entries with `needs: screens` unless the project has screens. A global install keeps them, because it serves every project.
2. **Conditional** skills whose `signals` match → install set.
3. **Ask-first** entries whose `when` holds (e.g. Graphify for a large codebase, Fast Anything for a measured slow command) → ask once with `requires` and `why`. Yes → install the skill and its tool; add its output folder (e.g. `graphify-out/`, `.archify/`, `.fast/`) to `.gitignore` unless the team wants it committed. Never enable a vendor's always-on "use me before every search" rule unless asked. Archify: install `archify` only; pages/PR diagrams only when asked. Fast Anything: CLI from `requires`, then `fast-anything` only (not companion skills); kit **performance** owns the workflow.
4. Need not in the manifest → `npx -y <skills_cli> find <keywords>`; shortlist up to 3.
5. Scanner (`policy.scanner.tool`) not on PATH → ask once to install it, with `requires` and `why`. No → log `scan skipped` in **Agent skills** and continue.

### Phase 3: Decide per skill

| Condition | Action |
|-----------|--------|
| In manifest (core or matched conditional), and missing | Install automatically |
| Found by search, owner in `trusted_owners`, installs ≥ `auto_install_min_installs`, and missing | Install automatically, tell the user after |
| Anything else | Ask once: skill, owner, installs, audit result, why it helps — with a recommendation |
| Audit shows a level in `block_audit_levels` | Do not install; report the finding |

### Phase 4: Install

`<skills_cli>` = manifest → `policy.skills_cli` (exact version).

1. Detect agents from [manifest.json](manifest.json) `clients` and `other_clients` (`detect`). None match → `.agents/skills/` and your own skills folder. Install only missing names (rule 5), checked per client folder: `npx -y <skills_cli> add <source>@<reviewed commit> --skill <name> -a <agents> --copy -y`, agents = `shared.skills_cli` plus each detected client's `skills_cli`. Global → `-g`. Copy into each detected client's `skill_dirs`. Project keeps only `project_context/` on a global install.
2. Read the **Security Risk Assessments** table (one row per skill; columns Gen, Socket, Snyk). The worst rating counts; any Socket alert counts as HIGH. At a blocked level → `npx -y <skills_cli> remove <name> -y`; report it, unless `policy.audit_exceptions` holds this skill, commit, and level. **No table or no row is not a pass** (`DO_NOT_TRACK` and `DISABLE_TELEMETRY` switch the audit off): use `policy.known_audits`, else ask before keeping it. Only the user adds an exception.
3. Scanner installed → `<tool> <args> .agents/skills/<name>` (static only; never drop `--no-llm` without the user's yes — it sends file contents to an AI provider). Read `risk_assessment` (`recommendation`, `max_issue_severity`) and `analysis_completeness.is_complete` from the JSON: `max_issue_severity` in `block_severity` → remove and report; otherwise not `SAFE` or incomplete → ask with the top findings (rule id, file:line, the flagged text) and your read of each — static scans flag keywords in docs (e.g. a security skill naming the attack it prevents), so recommend keep or remove per finding; `SAFE` and complete → keep. Exit code 2 → report the error; never treat it as a pass.
4. Confirm with `npx -y <skills_cli> list`.
5. Install fails (network, rate limit) → retry once, then continue the user's task without it and log the failure. Never stop the user's work over it.

### Phase 5: Update

**guide** advances a stage, or the user asks to get, update, refresh, or reinstall skills — including ones already installed:

1. Skills tracked by the skills CLI → `npx -y <skills_cli> check` first (read-only; prints a diff link per changed skill). Show the user each changed skill with its diff link and a one-line summary of what changed upstream, and flag new scripts, shell commands, network calls, or instructions to skip checks. Update only on the user's yes: `npx -y <skills_cli> update [names] -p -y` (`-g` for a global install). A stage advance runs the check only.
2. Not tracked (bundled copy) or `update` changed nothing but the user wants it → `npx -y <skills_cli> add <source> --skill <name> -a <agents> --copy -y`. This overwrites the folder: `git status` shows local edits in it → show them and ask before overwriting.
3. Sturdify's own skills, agents, rules, or templates → re-run the Sturdify installer the way it was installed: `--global` if `GLOBAL.md` is in `~/.agents/skills/`, else `--target .` (`npx github:NeerajMadhav/sturdify …`, or `node <kit>/bin/install.mjs …`; `--check` first shows what is out of date); `project_context/` text is kept and missing sections are appended. Files you edited are backed up to `.agents/sturdify-backup/` first, files the kit dropped are removed, and external skills move to the newly reviewed version. Remove everything with `--uninstall`.
4. Audit and re-scan each changed skill as in Phase 4 steps 2–3 (blocked level → remove and report); confirm with `npx -y <skills_cli> list`; report which changed.

### Phase 5b: Create a project skill (only when it earns its place)

Only when **all** hold: project-specific workflow or convention; came up ≥2 times (or user asked); no installed or trusted registry skill covers it; it changes agent behavior, not just a fact (facts → `learnings.md` via **learn**).

1. Ask once with a recommendation: name, one-line purpose, the repeated situations.
2. Yes → write `.agents/skills/<name>/SKILL.md` (copy to detected clients' `skill_dirs`). Frontmatter: `name` = folder; `description` with purpose, "Use for:", "Not for:", at most 190 characters. Body links `../GLOBAL.md`, lists steps, under 150 lines. No scripts unless unavoidable.
3. Name one request that should trigger it and one that should not; confirm the description separates them.
4. Scanner installed → scan the new skill folder as in Phase 4 step 3; fix any finding before keeping it (broad-trigger findings usually mean the description needs narrowing).

### Phase 6: Log and report

Append to `project_context/ops.md` → **Agent skills**: date, skill, source, action (installed / updated / blocked / asked / created), reason. Tell the user in 1–2 lines what changed and why.

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **kickoff** / **adopt** | At their end, once the stack is known |
| **guide** | Stage advanced → update check |
| **frontend** / **backend** | Use installed external skills alongside |
| **security-review** | Audit finding needs deeper review |

## Anti-Patterns

- Installing from unknown authors without asking, or with `--bypass-audit`
- Reinstalling a skill that is already present when the user did not ask to refresh it
- Replying "already installed" when the user asked to get or refresh a skill
- Blocking the user's task on a failed install
- Skill for a one-off task
