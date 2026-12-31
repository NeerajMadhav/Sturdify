# Sturdify

Make AI-built prototypes sturdy enough for real users.

Agent skills, subagents, and project templates that take a project from raw client requirements — or a half-built, AI-generated prototype — to a reliable MVP that 20–50 real people can use, one stage at a time, with evidence at every step. Works with any coding agent. Cursor, Claude Code, Codex, GitHub Copilot, Windsurf, Kiro, Antigravity, OpenCode, and Grok Build get their own formats; many more are recognised by name (`--list-tools`), or by the skills folder they already have; anything else works through two open standards (`AGENTS.md` and `.agents/skills/`).

## Quick start

**Needs:** Node.js 22+ and git. Python 3.11+ only if you later opt into Graphify.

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

**Claude Code plugin (Claude Code only).** `/plugin marketplace add NeerajMadhav/sturdify`, then `/plugin install sturdify@sturdify`. It brings the skills, subagents, rules, and git guard, but not the external skills or files for other clients. Use the plugin **or** the installer, not both, or everything loads twice.

**Any agent.** Omit `--tools` and the installer finds the agents you use, including one it has no name for if its folder already holds skills (`.newtool/skills/…`). `--tools a,b` picks them instead and is remembered, so later updates need no options; naming another adds it, and `--tools auto` goes back to detection. `--list-tools` shows every name. For an agent nobody has listed and that has no skills yet:

```bash
node sturdify/bin/install.mjs --target . --tools any                      # it reads AGENTS.md and .agents/skills
node sturdify/bin/install.mjs --target . --tools any --skills-dir .newtool/skills --rules-file .newtool/rules.md
```

The extra places are remembered, so updates and `--uninstall` cover them. To support an agent for everyone, add one entry to `skills/skill-scout/manifest.json` → `other_clients`. A chat with no file access can use [docs/short-form.md](docs/short-form.md). `--skip-external` installs without downloading external skills.

| Support | Agents | What they get |
|---------|--------|---------------|
| Full | Cursor, Claude Code, Antigravity | Skills, rules, subagents, git guard |
| No guard, or a partial one | Codex, GitHub Copilot, OpenCode, Grok Build, Gemini CLI | Skills, rules, subagents; Grok's terminal applies only the guard's blocks |
| Skills and rules | Windsurf, Kiro, and the rest of `--list-tools` | Subagent steps run inline. With `--global`, the installer names each agent whose user-level rules file is not known, so you can paste the rules or pass `--rules-file` |

Use one mode per machine and project: having both makes the agent list each skill twice.

Open the project in your agent and say one of (with a global install, `kickoff` or `adopt` creates `project_context/` from the templates bundled in the kickoff skill):

| Situation | Say |
|-----------|-----|
| New project | "Kick off a new project with these requirements: …" |
| Existing code | "Adopt this project into the kit" |
| Any time | "What next?" — finishes interrupted work first, then gives one next step |
| Fewer interruptions | "Take your time, I'll review at the end" — makes reversible decisions itself and lists them; still stops when stuck, or for anything high-risk or irreversible |

**Update:** re-run the installer (same mode). It keeps a record in `.agents/sturdify.json`, so it replaces only files it wrote. A file you edited, or your own skill with the same name, is first copied to `.agents/sturdify-backup/<time>/` and named in the output. Files the kit no longer ships are removed, and external skills move to the newly reviewed version. **Check:** the same command with `--check` shows missing, edited, and out-of-date files and changes nothing (exit 1 = needs an update). **Remove:** the same command with `--uninstall`; `project_context/` and your own files stay.

Installs made before 0.3.0 have no record. The first update backs up every kit file that differs from the new version, so expect a long list once.

Your `project_context/` text is never overwritten: new core template files are added, and template sections missing from your files are appended empty at the end. `ui.md`, `backend.md`, `data.md`, and `ml.md` are created by `kickoff` or `adopt` only when the project has screens, a server or API, stored data, or trains a model.

## What the installer puts in your project

| What | Where | Read by |
|------|-------|---------|
| Kit skills, plus vetted external skills not already in the project's skill folders | `.agents/skills/` | Cursor, Codex, Copilot, OpenCode, Windsurf, Antigravity |
| Same skills, for clients that don't read `.agents/skills/` | `.claude/skills/`, `.kiro/skills/`, `.grok/skills/`, `.trae/skills/`, … when those clients are selected | Agents with their own folder |
| 11 subagents, in each client's format | `.cursor/agents/`, `.claude/agents/`, `.codex/agents/`, `.grok/agents/`, `.github/agents/`, `.opencode/agents/`, `.agents/agents/`, `.gemini/agents/` | Cursor, Claude Code, Codex, Grok Build, Copilot, OpenCode, Antigravity, Gemini CLI |
| Always-on rules | Managed block in `AGENTS.md`; `CLAUDE.md` imports it when Claude Code is selected (the others read `AGENTS.md` directly) | All Agent-Skills clients |
| Git guard hook (asks before commit, push, merge, pull, rebase, git config writes, publishing with `gh`, and commands that discard work such as `reset --hard`; blocks `--author`, identity changes, AI trailers, skipped hooks; a best-effort backstop to rule 10, not a sandbox) | `.cursor/hooks.json`, `.claude/settings.json`, `.agents/hooks.json` (created only if absent, otherwise the entry to add is printed), with the script in a `hooks/` folder beside it | Cursor, Claude Code, Antigravity; Grok Build's terminal reads the same files but applies only the blocks. Codex hooks cannot ask, so it gets none |
| Project source of truth | `project_context/` (templates: `skills/kickoff/templates/project_context/`) | All |

With `--global` the same pieces go to your home folder instead, and no project files are written:

| What | Where |
|------|-------|
| Kit skills + all external skills (core and every stack skill, so no project needs its own) | `~/.agents/skills/` (shared), plus `~/.claude/skills/`, `~/.kiro/skills/`, `~/.gemini/config/skills/` when those clients are selected; `skill-scout` adds later ones with `skills add -g` |
| Subagents | `~/.cursor/agents/`, `~/.claude/agents/`, `~/.codex/agents/`, `~/.grok/agents/`, `~/.copilot/agents/`, `~/.config/opencode/agents/`, `~/.gemini/config/agents/` (editor only; Cloud Agents don't read them) |
| Always-on rules, one user-level file per selected client | Cursor `~/.cursor/rules/sturdify.mdc` · Claude Code `~/.claude/CLAUDE.md` · Codex `~/.codex/AGENTS.md` · Copilot `~/.copilot/copilot-instructions.md` · Windsurf `~/.codeium/windsurf/memories/global_rules.md` (6,000-char limit) · Kiro `~/.kiro/steering/AGENTS.md` · Antigravity `~/.gemini/GEMINI.md` · OpenCode `~/.config/opencode/AGENTS.md` · Grok Build `~/.grok/AGENTS.md` (its docs name the folder, not the file; confirm with `grok inspect`). `CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `GROK_HOME`, `COPILOT_HOME`, `KIRO_HOME`, and `OPENCODE_CONFIG_DIR` are honoured. Cursor documents User Rules (Customize → Rules), not this file; if the rule doesn't show there, paste `templates/AGENTS.block.md` into a User Rule |
| Git guard | Added to `~/.cursor/hooks.json`, `~/.claude/settings.json`, and `~/.gemini/config/hooks.json` next to your existing hooks (old file kept as `.bak`) |
| `project_context/` | Created per project by `kickoff` or `adopt` when you ask |

- **Auto-detect** (when `--tools` is omitted): a client is selected when its project folder (project install), its home config folder, or its CLI on PATH is found; PATH is checked by looking at the folders, so nothing is run. Nothing found → the shared `AGENTS.md` and `.agents/skills/` only, and the installer says so. Force a set with `--tools …`.
- **Cursor may list each skill twice** when both `.agents/skills/` and `.claude/skills/` exist (how Cursor handles that isn't documented). The copies are identical, so either works. If you don't use Claude Code here, install with `--tools cursor,codex`.
- **External skills:** a core set plus skills matched to the detected stack (React/Next, Postgres, Supabase; dependency files of a dozen ecosystems are read, listed in the manifest → `stack_files`, and your `.gitignore` is respected), downloaded through the skills CLI at the commit pinned in `skills-lock.json`, so upstream changes arrive only after a reviewed lock update (`skill-scout` shows the `npx skills check` diff and asks before updating). A project install skips the UI core skills when the project has no screens. A global install keeps them. Each selected client's folder is checked on its own, so a client you add later gets the same skills. A project install ignores your home folder, so the committed repo is complete for teammates. Your own copy of an external skill, or one you edited, is left alone. The skills CLI audit and the optional scanner are a first filter, not protection: [Trail of Bits got malicious skills past them](https://blog.trailofbits.com/2026/06/03/the-sorry-state-of-skill-distribution/), so the pin and the reviewed diff are the real control. A HIGH or CRITICAL audit rating blocks the skill, offline too (`policy.known_audits`). To accept one after reading its report, add it to `policy.audit_exceptions` in the manifest. Today that blocks `ci-cd-and-automation` (Snyk CRITICAL) and `supabase` (Snyk HIGH). If the skills CLI shows no audit (it skips it when `DO_NOT_TRACK` is set), the installer says so and relies on the reviewed pin. If [SkillSpector](https://github.com/NVIDIA/SkillSpector) is installed (optional, Python 3.12/3.13), every external skill is also scanned statically: a CRITICAL finding removes it; any other non-SAFE result is flagged for review (static scans flag keywords in documentation skills, so review rather than auto-remove). Offline, bundled copies are used. `--skip-external` skips downloads.

## How work flows

**Stages** (tracked in `project_context/maturity.yml`): intake → discover → spec → architecture & data → plan → build → verify → harden → ship → learn. Each stage has an exit check; `guide` tells you where you are.

**From idea to MVP:** decide once, then build a thin foundation first (sign-in, data, validation, logs, backups, automatic checks), then one must-have feature at a time, then harden once. The basics that make an MVP reliable are in from the first slice, and you can try the product after every slice.

**Process fits the size of the work:**

| Work | What happens |
|------|--------------|
| Small, clear change | The agent edits the code, runs the related tests, and tells you |
| Several files | A 3–10 line plan in the chat or your IDE's plan mode, then it edits the files |
| Several units or sessions, or you ask for a plan | One short plan file (about 120 lines at most), your approval, then unit by unit (`execute`) |

**Large work** (`execute`): `architect` checks the plan first when it adds a module, service, data store, or AI feature. Each unit is built and proven in the main conversation. After the last unit there is one full test run and one review of the whole change; `ui-reviewer`, `data-reviewer`, `security-auditor`, and `evaluator` join only when the change touches their area. Migrations, auth, tenant data, and payments are reviewed straight away.

**Tests match the change:** related tests while working; the full suite once at the end for a major change, before a merge or release, or when you ask. A fix re-runs only what it affects.

One fix budget for each unit: 3 rounds in total, then it is marked blocked and you're asked, with a recommendation. Progress is saved after every unit, so an interrupted session resumes where it stopped.

**No setup needed.** Without a `project_context/` folder the agent works from the code itself. After the first real piece of work it asks once whether to save what it learned: **Quick** (five short files), **Full** (stage, readiness, gap list), or **Not now**. It never creates the folder on its own. The kit's templates are blank forms shared by every project: real details go only into the copy in your project's own repo, and the validator fails if any get into a template.

**Any model.** No model name is built in. Subagents use the model you picked; the agent may use a lighter one your tool offers for simple jobs, and tells you when a task deserves a stronger one. To set your own, say "always use <model> for light work".

**Switch tools whenever you like.** Start in one agent and say "continue" in another: it reads the saved progress, or the uncommitted changes if there is none, and carries on.

**Checkpoints for anything beyond a small change**, not just plans: `project_context/tracker.md` → **Checkpoint** always shows the task in progress, its steps, what's done (with evidence), the exact next step, and blockers; plans also keep a **Progress** checklist and a **Resume** line. A new chat — or a different tool — reads it first, checks "done" against the code and `git status`, and continues. Only the main agent writes it, so parallel subagents can't overwrite each other. Ask "what next?" to see it. No subagent support → the same steps run inline. Checking agents have no file-editing tools. Those that run tests do have a shell and could write through it, so `execute` compares `git status` before and after them. If a sandbox blocks a test run they report INCONCLUSIVE and the main agent runs it — never a silent pass.

## What the kit enforces

**Product and process**
- Wrong input is corrected with evidence, whether it comes from you, a plan, a kit file, or another agent
- Facts outside the repo that can change are looked up on the web, with sources; costly decisions get a deeper look (`PLAYBOOK.md` Part 4)
- Requirements, users, and architecture are written down before code; P0/P1/Later priorities; questions grouped into at most two rounds, each with a recommended default
- Traceability: feature IDs link spec → plan → tests → commits; one trace ID across the parts that exist
- Lessons and preferences kept as one-sentence entries, compacted at 350 lines with an archive (`learn`)
- One knowledge map in `PLAYBOOK.md`: where each kind of fact lives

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
npm run validate        # structure; or: node bin/validate.mjs  /  powershell -File scripts\validate.ps1
npm test                # behaviour: git guard, installer, external skills, stack detection
npm run updates         # needs the network: newer pinned skills, skills CLI, or agents to review; also runs weekly in CI
node evals/run-triggers.mjs   # do the descriptions pick the right skill? one model call through your own CLI
claude plugin validate . --strict
skillspector scan .agents/skills --recursive --no-llm --fail-on-incomplete           # before a release: bundled skills
skillspector scan skills --recursive --max-skills 50 --no-llm --fail-on-incomplete   # kit skills
skillspector scan agents --no-llm --fail-on-incomplete; skillspector scan templates/hooks --no-llm --fail-on-incomplete   # agents, git guard hook
npx skills check        # moving an external-skill pin: read each diff link, then `npx skills update <names> -p -y` updates .agents/skills and skills-lock.json
```

On managed Windows machines, Microsoft Defender's attack-surface-reduction rule for low-prevalence executables blocks the pip-built `skillspector.exe` ("Access is denied"), so the installer logs the scan as skipped. Use SkillSpector's Docker image or ask IT for an exclusion; don't work around the policy.

With SkillSpector 2.13.9, kit skills report 24 known findings (2 HIGH, 22 MEDIUM, none CRITICAL), all reviewed: anti-pattern lines like "…without approval", a security checklist naming "access tokens", the "update skills" trigger, unpinned `npx` in docs (since pinned to exact versions; rescan to confirm), and no `allowed-tools` frontmatter. Agents and the git guard scan SAFE. Triage only new ones.

The validator checks skill frontmatter against the Agent Skills spec, that every skill appears in the `PLAYBOOK.md` trigger table, size budgets (rules block ≤ 3.5 KB, `GLOBAL.md` ≤ 13 KB, `PLAYBOOK.md` ≤ 21 KB, skills ≤ 9 KB, descriptions ≤ 190 characters each and 6,000 in total, exact versions on every `npx -y`), routing references, markdown links and anchors, subagent frontmatter, the skill-scout manifest, `maturity.yml` and its owner skills, the plugin files, and trigger-eval coverage. Run it after every edit; record what changed in `SOURCES.md`.

| Path | Contents |
|------|----------|
| `skills/` | 37 skills + `GLOBAL.md` (the core, read once: rules, context budget, tests, Done loop, code) + `PLAYBOOK.md` (lookup only: routing, checkpoints, research, subagents, stage machine, knowledge base) |
| `agents/` | 11 subagents |
| `skills/kickoff/templates/project_context/` | `project_context/` templates (inside a skill so global installs carry them) |
| `templates/` | The `AGENTS.md` block and the git guard (`templates/hooks/`) |
| `.claude-plugin/`, `hooks/` | Claude Code plugin: manifest, marketplace entry, hooks |
| `test/`, `evals/` | Behaviour tests; prompts that must pick each skill |
| `docs/short-form.md` | The playbook as one prompt, for a model without the kit |
| `.agents/skills/`, `skills-lock.json` | Bundled external skills (offline fallback) and their pinned versions |
| `skills/skill-scout/manifest.json` | Auto-install policy, core and stack-matched skills, ask-first tools |
| `bin/` | `install.mjs` (parts in `lib/`), `validate.mjs` (cross-platform); `scripts/` has Windows wrappers |
| `SOURCES.md` | Origin of every skill and what changed |

## License

Sturdify is [MIT](LICENSE). That covers only Sturdify's own work. Report a vulnerability privately; see [SECURITY.md](SECURITY.md). Every external skill, ruleset, idea, or standard used here keeps its own license, and **credit for that part goes only to the original person or organization** — even if we have not named them yet in the notices. Full list: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Origin map: [SOURCES.md](SOURCES.md).
