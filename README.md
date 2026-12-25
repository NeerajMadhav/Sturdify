# Sturdify

[![validate](https://github.com/NeerajMadhav/Sturdify/actions/workflows/validate.yml/badge.svg)](https://github.com/NeerajMadhav/Sturdify/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/github/license/NeerajMadhav/Sturdify)](LICENSE)
[![Node.js 18+](https://img.shields.io/badge/node-%3E%3D18-339933)](package.json)

Make AI-built prototypes sturdy enough for real users.

Agent skills, subagents, and project templates that take a project from raw client requirements — or a half-built, AI-generated prototype — to a reliable MVP that 20–50 real people can use, one stage at a time, with evidence at every step. Works with the main Agent-Skills clients: Cursor, Claude Code, Codex, GitHub Copilot, Windsurf, Kiro, Antigravity, and OpenCode.

## Quick start

**Needs:** Node.js 18+ and git. Python 3.11+ only if you later opt into Graphify.

**Once per machine (recommended for solo use).** Every project you open gets the skills, subagents, rules, and git guard, with nothing added to the repo:

```bash
npx github:NeerajMadhav/sturdify --global
# or, from a clone: node sturdify/bin/install.mjs --global
# Windows PowerShell: powershell -File sturdify\scripts\install.ps1 -Global
```

**Per project (for teams and cloud agents).** Commits the kit into the repo, so teammates and Cursor Cloud Agents (which don't read your home folder) get it too. Run from inside the project folder:

```bash
npx github:NeerajMadhav/sturdify --target .
# or: node sturdify/bin/install.mjs --target /path/to/your-project
# Windows PowerShell: powershell -File sturdify\scripts\install.ps1 -Target C:\path\to\your-project
```

Options: `--tools cursor,claude,codex,copilot,windsurf,kiro,antigravity,opencode` picks the clients (omit to auto-detect; the ids, markers, and paths live in `skills/skill-scout/manifest.json` → `clients`, so adding a client is one entry there), and `--skip-external` installs without downloading external skills. Use one mode per machine and project: having both makes the agent list each skill twice.

Open the project in your agent and say one of (with a global install, `kickoff` or `adopt` creates `project_context/` from the templates bundled in the kickoff skill):

| Situation | Say |
|-----------|-----|
| New project | "Kick off a new project with these requirements: …" |
| Existing code | "Adopt this project into the kit" |
| Any time | "What next?" — finishes interrupted work first, then gives one next step |

Re-run the installer (same mode) any time to update the kit. Your `project_context/` text is never overwritten: new core template files are added, and template sections missing from your files are appended empty at the end. `ui.md`, `backend.md`, `data.md`, and `ml.md` are created by `kickoff` or `adopt` only when the project has screens, a server or API, stored data, or trains a model.

## What the installer puts in your project

| What | Where | Read by |
|------|-------|---------|
| Kit skills, plus vetted external skills not already in the project's skill folders | `.agents/skills/` | Cursor, Codex, Copilot, OpenCode, Windsurf, Antigravity |
| Same skills, for clients that don't read `.agents/skills/` | `.claude/skills/`, `.kiro/skills/` when those clients are selected | Claude Code, Kiro |
| 11 subagents | `.cursor/agents/`, `.claude/agents/` (converted) | Cursor, Claude Code |
| Always-on rules | Managed block in `AGENTS.md`; `CLAUDE.md` imports it when Claude Code is selected (the others read `AGENTS.md` directly) | All Agent-Skills clients |
| Git guard hook (asks before commit, push, merge, pull, rebase, and git config writes; blocks `--author`, identity changes, AI trailers, skipped hooks; a best-effort backstop to rule 10, not a sandbox) | `.cursor/hooks.json` (only if absent), `.cursor/hooks/git-guard.mjs` | Cursor |
| Project source of truth | `project_context/` (templates: `skills/kickoff/templates/project_context/`) | All |

With `--global` the same pieces go to your home folder instead, and no project files are written:

| What | Where |
|------|-------|
| Kit skills + all external skills (core and every stack skill, so no project needs its own) | `~/.agents/skills/` (shared), plus `~/.claude/skills/`, `~/.kiro/skills/`, `~/.gemini/config/skills/` when those clients are selected; `skill-scout` adds later ones with `skills add -g` |
| Subagents | `~/.cursor/agents/`, `~/.claude/agents/` (editor only; Cloud Agents don't read them) |
| Always-on rules, one user-level file per selected client | Cursor `~/.cursor/rules/sturdify.mdc` · Claude Code `~/.claude/CLAUDE.md` · Codex `~/.codex/AGENTS.md` · Copilot `~/.copilot/copilot-instructions.md` · Windsurf `~/.codeium/windsurf/memories/global_rules.md` (6,000-char limit) · Kiro `~/.kiro/steering/AGENTS.md` · Antigravity `~/.gemini/GEMINI.md` · OpenCode `~/.config/opencode/AGENTS.md`. `CODEX_HOME`, `COPILOT_HOME`, `KIRO_HOME`, and `OPENCODE_CONFIG_DIR` are honoured. Cursor documents User Rules (Customize → Rules), not this file; if the rule doesn't show there, paste `templates/AGENTS.block.md` into a User Rule |
| Git guard | `~/.cursor/hooks/git-guard.mjs`, added to `~/.cursor/hooks.json` next to your existing hooks (old file kept as `hooks.json.bak`) |
| `project_context/` | Created per project by `kickoff` or `adopt` when you ask |

- **Auto-detect** (when `--tools` is omitted): a client is selected when its project folder (project install), its home config folder, or its CLI on PATH is found; PATH is checked by looking at the folders, so nothing is run. Nothing found → Cursor, and the installer says so. Force a set with `--tools …`.
- **Cursor may list each skill twice** when both `.agents/skills/` and `.claude/skills/` exist (how Cursor handles that isn't documented). The copies are identical, so either works. If you don't use Claude Code here, install with `--tools cursor,codex`.
- **External skills:** a core set plus skills matched to the detected stack (React/Next, Postgres, Supabase), downloaded through the skills CLI at the commit pinned in `skills-lock.json`, so upstream changes arrive only after a reviewed lock update (`skill-scout` shows the `npx skills check` diff and asks before updating). A project install skips the UI core skills when the project has no screens. A global install keeps them. An external skill already in this install's skill folders is left in place (a project install ignores your home folder, so the committed repo is complete for teammates). Only a needed skill that is missing is installed. The skills CLI audit and the optional scanner are a first filter, not protection: [Trail of Bits got malicious skills past them](https://blog.trailofbits.com/2026/06/03/the-sorry-state-of-skill-distribution/), so the pin and the reviewed diff are the real control. Audit WARN/FAIL at HIGH or CRITICAL is removed. If [SkillSpector](https://github.com/NVIDIA/SkillSpector) is installed (optional, Python 3.12/3.13), every external skill is also scanned statically: a CRITICAL finding removes it; any other non-SAFE result is flagged for review (static scans flag keywords in documentation skills, so review rather than auto-remove). Offline, bundled copies are used. `--skip-external` skips downloads.

## How work flows

**Stages** (tracked in `project_context/maturity.yml`): intake → discover → spec → architecture & data → plan → build → verify → harden → ship → learn. Each stage has an exit check; `guide` tells you where you are.

**Build loop per plan unit** (`execute`):

1. `architect` reviews the plan when it adds a module, service, data store, integration, or AI feature
2. `implementer` builds one unit and deletes what it replaced
3. `verifier` proves the acceptance criteria
4. `ui-reviewer`, `data-reviewer`, `security-auditor`, `evaluator` — in parallel, only the ones the unit needs
5. After all units: `reviewer`, then `quality-gate`

One fix budget for the whole unit: 3 rounds in total across `implementer` and `debugger`, then the unit is marked blocked and you're asked, with a recommendation. Progress is checkpointed after every step, so an interrupted session resumes where it stopped.

**Checkpoints for any large task**, not just plans: `project_context/tracker.md` → **Checkpoint** always shows the task in progress, its steps, what's done (with evidence), the exact next step, and blockers; plans also keep a **Progress** checklist and a **Resume** line. A new chat — or a different tool — reads it first, checks "done" against the code and `git status`, and continues. Only the main agent writes it, so parallel subagents can't overwrite each other. Ask "what next?" to see it. No subagent support → the same steps run inline. Checking agents are read-only; if a sandbox blocks a test run they report INCONCLUSIVE and the main agent runs it — never a silent pass.

## What the kit enforces

**Product and process**
- Requirements, users, and architecture are written down before code; P0/P1/Later priorities; one question at a time with a recommendation
- Traceability: feature IDs link spec → plan → tests → commits; one trace ID across the parts that exist
- Lessons and preferences kept as one-sentence entries, compacted at 350 lines with an archive (`learn`)
- One knowledge map in `GLOBAL.md`: where each kind of fact lives

**Code**
- Validation at the trust boundary: the trusted side is authoritative, and a client mirrors it when one exists; responses use explicit output types
- Maintainable structure: domain modules, inward dependencies, one shared contract, providers behind adapters, boundaries checked by a tool
- No dead code: agents delete what they replace; Knip / Vulture / deptry in CI with a baseline that only goes down (`dead-code`)
- Quality gate: format, lint, types, tests, coverage, secrets, static security analysis, dependency audit — never passed by lowering thresholds
- A product with screens gets a professional UI, not the generic AI look; one component library; rendered desktop and mobile checks

**Security and data**
- Access matrix (roles × actions × scope), deny by default, a test per deny case; tenant isolation at the data layer when more than one customer shares the system
- Constraints, transactions, correct types, zero-downtime migrations, a data lifecycle table
- AI features: output schemas, an eval set gating every prompt/model change, guardrails, traces, cost caps, fallbacks, and untrusted streamed agent output. A ready agent server or agent-to-UI protocol is added only when the product needs one and you say yes

**Operations**
- A deployed service is scale-out-ready from day one (stateless, health checks, graceful shutdown); load balancer → autoscaling → Kubernetes only on measured triggers. A CLI, library, or static site keeps only the runtime parts it ships
- Structured logs, client and server error capture, audit trail for sensitive actions

**Skills and tools**
- `skill-scout` installs skills for the detected stack (manifest skills, or trusted owners with ≥10K installs and a clean audit) and asks for anything else; checks for updates at each stage and updates only after you see the diff
- Version-specific code is checked against official docs on the web (`source-driven-development`)
- Project-specific skills are proposed only for repeated workflows no trusted skill covers — and only with your yes
- Graphify code graph offered for large codebases (ask first)
- Archify map offered when you ask for a diagram, or when adopt finds an unfamiliar codebase with several components (ask first). Pages and PR diagrams only when you ask
- Fast Anything offered when a command is measured as slow and you want proof-gated trials (ask first). Needs Node 24.14+; use trusted projects and disposable data
- A project with screens gets its own repo-root `DESIGN.md`, filled from that product. Another company's design file is copied only when you name that look

## Readiness levels

| Level | Means |
|-------|-------|
| prototype | Happy path runs locally |
| demo | Safe to show clients with sample data |
| client-mvp | Real users on real data — the default target; 20–50 is the usual example size |
| production | Operated at scale: tested restore, alerts, rollback, zero-downtime deploys |

The checks behind each level live in `project_context/maturity.yml` (template: `skills/kickoff/templates/project_context/maturity.yml`). Kickoff, adopt, and maturity-gate fit that checklist to the project: wording follows its screens, accounts, data, and scale; a check is `n/a` only when that part cannot exist; ids stay.

## Maintaining the kit

```bash
npm run validate        # or: node bin/validate.mjs  /  powershell -File scripts\validate.ps1
skillspector scan .agents/skills --recursive --no-llm --fail-on-incomplete           # before a release: bundled skills
skillspector scan skills --recursive --max-skills 50 --no-llm --fail-on-incomplete   # kit skills
skillspector scan agents --no-llm --fail-on-incomplete; skillspector scan templates/cursor --no-llm --fail-on-incomplete   # agents, git guard hook
npx skills check        # moving an external-skill pin: read each diff link, then `npx skills update <names> -p -y` updates .agents/skills and skills-lock.json
```

On managed Windows machines, Microsoft Defender's attack-surface-reduction rule for low-prevalence executables blocks the pip-built `skillspector.exe` ("Access is denied"), so the installer logs the scan as skipped. Use SkillSpector's Docker image or ask IT for an exclusion; don't work around the policy.

With SkillSpector 2.13.9, kit skills report 24 known findings (2 HIGH, 22 MEDIUM, none CRITICAL), all reviewed: anti-pattern lines like "…without approval", a security checklist naming "access tokens", the "update skills" trigger, unpinned `npx` in docs (deliberate: latest version plus the skills CLI audit), and no `allowed-tools` frontmatter. Agents and the git guard scan SAFE. Triage only new ones.

The validator checks skill frontmatter against the Agent Skills spec, that every skill appears in the `GLOBAL.md` trigger table, size budgets (`GLOBAL.md` ≤ 20 KB, skills ≤ 9 KB), routing references, markdown links and anchors, subagent frontmatter, the skill-scout manifest, and `maturity.yml`. Run it after every edit; record what changed in `SOURCES.md`.

| Path | Contents |
|------|----------|
| `skills/` | 37 skills + `GLOBAL.md` (core rules, Done loop, routing, stage machine, checkpoints, knowledge base, model routing incl. small models) + `PLAYBOOK.md` (the task steps every agent follows) |
| `agents/` | 11 subagents |
| `skills/kickoff/templates/project_context/` | `project_context/` templates (inside a skill so global installs carry them) |
| `templates/` | The `AGENTS.md` block and Cursor hooks (`templates/cursor/`) |
| `.agents/skills/`, `skills-lock.json` | Bundled external skills (offline fallback) and their pinned versions |
| `skills/skill-scout/manifest.json` | Auto-install policy, core and stack-matched skills, ask-first tools |
| `bin/` | `install.mjs`, `validate.mjs` (cross-platform); `scripts/` has Windows wrappers |
| `SOURCES.md` | Origin of every skill and what changed |

## License

Sturdify is [MIT](LICENSE). That covers only Sturdify's own work. Report a vulnerability privately; see [SECURITY.md](SECURITY.md). Every external skill, ruleset, idea, or standard used here keeps its own license, and **credit for that part goes only to the original person or organization** — even if we have not named them yet in the notices. Full list: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Origin map: [SOURCES.md](SOURCES.md).
