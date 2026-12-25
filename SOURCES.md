# Sources

Where each skill came from and what changed. Update this whenever a skill is added, copied, or materially edited.

## Copied from local skills (`~/.cursor/skills`, 2026-12-08)

Copied unchanged: accessibility, debug, documentation, explore, improvement, incident-response, integration, refactor, testing-strategy. Copied, then modified later (see the table below): brainstorm, code-review, dependency-upgrade, deployment, git-workflow, performance, tech-debt.

Not copied: `evanke-slicksheet` (personal, not general-purpose).

## Copied and modified

| Skill | Change |
|-------|--------|
| `GLOBAL.md` | Kit rules, Done loop, stage machine, checkpoints, model routing; **Code** section adapted from DietrichGebert/ponytail (MIT). File-header paragraph + why-comments-while-coding; mirrored in AGENTS.block, code-review, refactor, preferences template (2026-12-21) |
| `feature-design` | Reads `project_context/` during grounding; links new specs in `requirements.md` |
| `plan` | Reads `project_context/` constraints and `ops.md` commands; adds units to `tracker.md` |
| `execute` | Resume interrupted units first; delegation pipeline (implementer → verifier → ui-reviewer / security-auditor → reviewer → quality-gate); bounded retries, debugger escalation, inline fallback, checkpoint after every step |
| `verify` | Takes proof commands from `ops.md`; bounded fix loop (max 3 attempts, stop on repeated failure, never weaken tests) |
| `security-review` | Multi-tenancy and abuse/rate-limit checklists; access matrix with deny-by-default and per-deny tests; session, upload, webhook, CORS/header, least-privilege checks (OWASP ASVS ideas) |
| `frontend` | Established component library recorded in `ui.md`; "professional, not generated" rules; design contract per screen; rendered desktop/mobile check; client validation mirroring the server; one data layer; forms and data checklist |
| `backend` | Reads architecture/data/preferences; wired to external skills; schema validation with shared schema; request/response checklist (DTOs, mass assignment, pagination, idempotency); runtime readiness for scale-out (12-factor ideas) |
| `api-design` | One error shape (RFC 9457 or repo envelope); contract as the shared validation source; page-size and response-allowlist checks |
| `db-schema` | Expand/contract migrations, correct types, `tenant_id` rules, data lifecycle table, pooling check |
| `architecture` | "Production shape": runtime baseline and a measured scaling ladder (load balancer → autoscaling → Kubernetes) |
| `observability` | End-to-end trace ID from browser to jobs and AI calls; frontend error capture; audit trail |
| `plan`, `quality-gate`, `adopt` | Feature-ID traceability and per-unit reviews; boundary and eval checks; parallel explorer inventory |
| `compound` | Hands one-sentence lessons to `learn`; adds a pointer to `learnings.md` |
| `git-workflow`, `GLOBAL.md` rule 10, `AGENTS.block.md` | Commit/push only when the user asks (commit ≠ push); commit as the user's own git identity, no `--author`, config edits, or AI trailers (2026-12-10) |
| `git-workflow` | **Split into PRs** and **PR autopilot** phases, rewritten in kit words from ideas in Cursor's built-in `split-to-prs` and `autopilot` skills; bound to rule 10 (approved split = commit ask; push/PR need their own yes; autopilot covers that PR branch only) (2026-12-10) |
| `code-review`, `security-review` | **Fresh-context second opinion** with the kit's `reviewer` / `security-auditor`, rewritten from the idea behind Cursor's `review-bugbot` / `review-security`; works without Cursor (2026-12-10) |
| `skill-scout`, `manifest.json` `policy.scanner`, `install.mjs`, README release check | Optional second security gate with [NVIDIA/SkillSpector](https://github.com/NVIDIA/SkillSpector) (Apache-2.0), static `--no-llm` scans; tool is invoked, not bundled (2026-12-10) |
| `architecture`, `brainstorm` | Optional **council** for one-way-door decisions (3 lenses, anonymized peer review, synthesis), rewritten from aiwithremy/claude-skills-llm-council and Karpathy's llm-council; **capacity estimate** before picking a scale rung, from the system-design skill (maddhruv, MIT) (2026-12-10) |
| `performance` | Cache stampede guard (TTL jitter, single rebuild), from the same system-design skill (2026-12-10) |
| `frontend`, `agents/ui-reviewer.md` | Optional deterministic AI-look and quality scan with [pbakaus/impeccable](https://github.com/pbakaus/impeccable) `detect` (Apache-2.0); invoked via npx, not bundled (2026-12-10) |
| `quality-gate`, `execute`, `dead-code`, `dependency-upgrade`, `security-review`, `deployment`, `tech-debt`, `observability`, `compound`, `agents/` | Consistency pass: quality-gate hands off to code-review (no verify loop); one end-of-plan order and checkpoint kept through Phase 4; commits only proposed (rule 10); exclusive security verdicts; Go sets stage 9; manual-only skills shown as `/commands`; implementer and architect leave parent-owned files to the parent (2026-12-10) |
| `templates/cursor/` (git-guard hook), `install.mjs`, `validate.mjs` | Original; Cursor hooks format (`beforeShellExecution`, `permission: ask/deny`). Enforces rule 10 in Cursor; validator runs its decision cases (2026-12-10) |
| `install.mjs --global`, `kickoff`/`adopt`/`guide`, `AGENTS.block.md`, `validate.mjs` | Original; once-per-machine install into documented user-level locations (`~/.agents/skills`, `~/.claude/skills`, `~/.cursor/agents`, `~/.cursor/hooks.json`, `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`); `project_context/` templates moved into `skills/kickoff/templates/` so kickoff/adopt create them in any project; validator runs a global install into a fake home (2026-12-10) |
| `kickoff`, `adopt`, `GLOBAL.md`, `install.mjs`, `ai-features` Phase 6, `ml.md` template | Original; `project_context/` shaped by the project: 10 core files always, `ui.md` / `backend.md` / `data.md` / `ml.md` only when the project has screens, a server or API, stored data, or model training; fine-tuning rules (measure the base model first, dataset license and consent, held-out test split, versioned artifacts) (2026-12-11) |
| `security-review` live probes, `maturity.yml` MVP-22 | Informed by 2026 audits of deployed vibe-coded apps ([arXiv 2606.23130](https://arxiv.org/html/2606.23130)), where broken access control was the top flaw: logged-out, other-user-ID, and public-key requests against the running app (2026-12-11) |
| `GLOBAL.md` rule 5, `AGENTS.block.md` item 4 | Original; process sized to the task (no spec or plan file for bug fixes, refactors, tests, or 1–2 files), informed by reports that specs pay off mainly on multi-file features (2026-12-11) |
| `install.mjs` pinned external skills, `skill-scout` Phase 5, README | Original; installs at the commit in `skills-lock.json` (skills CLI `owner/repo@commit`), updates only after `npx skills check` diff review; scanners called a first filter after [Trail of Bits](https://blog.trailofbits.com/2026/06/03/the-sorry-state-of-skill-distribution/) bypassed them (2026-12-11) |
| `GLOBAL.md` rule 12, `AGENTS.block.md` item 4 | Original; feedback loop only when a decision needs the user (scope gap, plan approval, after each plan unit, stuck after retries, high-risk sign-off, irreversible action): ask, wait, apply the answer, continue (2026-12-14) |
| `code-review` file coverage, `skill-scout` Archify ask-first, `DESIGN.md` template | Original rules informed by [Alibaba Open Code Review](https://github.com/alibaba/open-code-review) (every changed file reviewed or skipped with a reason; caller-visible behavior changes reported) and the [DESIGN.md](https://github.com/VoltAgent/awesome-design-md) file shape. The OCR CLI is not installed. Brand design files are not copied unless the user names that look (2026-12-14) |
| `GLOBAL.md` bug-fix choice, `debug` Phase 4, `AGENTS.block.md` item 5 | Original; after the cause is known, choose the fix the situation needs: shared cause once, or only the wrong caller or path, then update what that fix breaks. No symptom patch (2026-12-14) |
| `agents/debugger.md`, `plan`, `quality-gate`, `AGENTS.block.md` | Consistency pass: debugger no longer always edits the shared function; plan loads for a bug only when it touches 3+ files; quality-gate and the always-on rule use the same fix choice, including a design rethink when the design is wrong (2026-12-14) |
| `maturity-gate`, `kickoff`, `adopt`, `frontend`, `backend`, `db-schema`, `ai-features`, `maturity.yml` | Original; the starter demo, client-mvp, and production checks are fitted to each project. Ids stay. Check text follows that project's surfaces and scale. `n/a` only when the part cannot exist. A later screen, server, store, or model reopens the check (2026-12-14) |
| `GLOBAL.md` stages 3 and 6, `kickoff`, `architecture`, `deployment`, `security-review`, `observability`, context templates | Original; product-shape defaults follow the parts the project has. Stage exits, architecture baseline, deploy lines, security roles, and scale fallbacks apply only when that part exists. An unknown scale number stays marked `assumed` (2026-12-14) |
| `guide`, `adopt`, `architecture`, `maturity-gate`, `deployment`, `security-review`, `observability`, `kickoff` | Consistency pass: `n/a` sections count as filled; code structure, load checks, gap order, audit fields, and deploy re-score follow the parts the project has (2026-12-14) |
| `GLOBAL.md`, `AGENTS.block.md`, `deployment`, `adopt`, `guide`, `security-review`, `backend`, `skill-scout`, `install.mjs`, review agents | Review fixes: trust rules follow the trusted side; stage 0 accepts adopt's code-based requirements; stage 8 accepts a Go for the target release; UI core skills skip a project with no screens; backend paths no longer match every language file; security and data reviewers skip absent parts; guide sends stale checks and role columns back for a refresh (2026-12-14) |
| `install.mjs`, `skill-scout` | Original; an external skill already present in the project or in the global skill folders is not installed again. Only a needed missing skill is installed. A refresh still happens only when asked (2026-12-14) |
| `README.md` | Readiness wording matches the current rules: validation at the trust boundary, traces across the parts that exist, UI and tenant isolation only when that part exists, and a project install lists only external skills that are not already present (2026-12-14) |
| `skills/PLAYBOOK.md`, `GLOBAL.md`, `AGENTS.block.md`, agents | Original; the task playbook sits next to `GLOBAL.md` so installs carry it. GLOBAL, the always-on block, and each agent tell the agent to follow it. `GLOBAL.md` wins if the two differ (2026-12-14) |
| `plan`, `execute`, Checkpoints, `tracker.md`, `explore`, `debug`, `adopt`, `feature-design`, `PLAYBOOK.md`, `guide`, `AGENTS.block.md`, planner/implementer/debugger | Ideas from [othmanadi/planning-with-files](https://github.com/othmanadi/planning-with-files) (Findings, Errors table, verify-before-complete) and Template M from [nidhinjs/prompt-master](https://github.com/nidhinjs/prompt-master) (task brief). Full skills not installed; no dual plan system, no claude-mem, Graphify kept over Understand-Anything. Consistency: always-on block, guide resume, and writing agents read/update Findings and Errors (2026-12-15) |
| `ai-features`, `architecture`, `frontend`, `backend`, `security-review`, `architecture.md`, `maturity.yml` MVP-18, `GUIDE.md`, architect, ui-reviewer, README, SOURCES, THIRD_PARTY_NOTICES | Agent-tool and agent-UI rules rewritten from TrueForge and AG-UI; applied only when that part exists. Runtimes not bundled. Consistency: backend and frontend route to `ai-features`; architecture records the harness choice; MVP-18 names tool secrets and streamed output (2026-12-20) |
| `performance`, `skill-scout` manifest ask-first, README, SOURCES, THIRD_PARTY_NOTICES | Proof-gated performance ideas from [EL4CTEO/fast-anything](https://github.com/EL4CTEO/fast-anything): private trial, checks + matching output + speedup clear of noise, time with memory, undo. CLI/skill ask-first only; not bundled (2026-12-21) |
| `install.mjs`, `skill-scout` manifest `shared` + `clients` + `screens`, README, validate | Multi-client Agent Skills install (Cursor, Claude Code, Codex, Copilot, Windsurf, Kiro, Antigravity, OpenCode) driven by one manifest table; auto-detect from project/home markers and PATH lookup; user-level rule paths checked against each vendor's docs (Kiro steering, Windsurf global_rules.md, Copilot ~/.copilot, OpenCode ~/.config/opencode, Antigravity ~/.gemini/config/skills) (2026-12-21) |
| `.github/workflows/validate.yml`, `SECURITY.md`, README badges | Original. CI runs `node bin/validate.mjs` on Linux and Windows. README badges are only the CI check, MIT, and Node 18+; no npm, download, or skills.sh badge, because the package is private and the repo is not listed on skills.sh (2026-12-21) |

## New in this kit

| Skill / file | Ideas drawn from |
|--------------|------------------|
| `guide` | Original |
| `kickoff` | BMAD-Method (requirements and architecture artifacts before code) |
| `adopt` | Original |
| `maturity-gate` | Production-readiness guidance for AI-built multi-tenant SaaS (tenant isolation tests, tested restore, change control) |
| `quality-gate` | Lint, typecheck, tests, gitleaks, Semgrep / CodeQL / SonarQube, dependency audit; addyosmani `constraint-driven-development` (never lower the bar) |
| `skill-scout` + `manifest.json` | vercel-labs `find-skills`; skills CLI audits (Gen, Socket, Snyk) |
| `learn` | ECC `continuous-learning-v2` (small scoped items); Compound Engineering `ce-compound` (capture only verified lessons) |
| `dead-code` | Knip docs ("adopt gradually": baseline, rules, `--max-issues`); Vulture and deptry docs (confidence levels, whitelists); repowise dead-code tool comparison (2026) |
| `ai-features` | Original; eval-driven development practice (golden sets, model-graded rubrics), OWASP Top 10 for LLM applications (prompt injection, insecure output handling), OpenTelemetry GenAI conventions. Agent-runtime ideas rewritten from [truefoundry/trueforge](https://github.com/truefoundry/trueforge) (sandbox secrets, deferred tools, large-result offload, compute aggregates in code) and [ag-ui-protocol/ag-ui](https://github.com/ag-ui-protocol/ag-ui) (untrusted stream, real user consent). Runtimes and SDKs not bundled; Rattle not added (2026-12-20) |
| `agents/*.md` (planner, architect, explorer, implementer, verifier, reviewer, security-auditor, data-reviewer, ui-reviewer, evaluator, debugger) | Cursor and Claude Code subagent docs; ECC agent roles |

## External skills (installed by the skills CLI, copy mode, pinned in `skills-lock.json`)

| Skill | Source | Notes |
|-------|--------|-------|
| find-skills | vercel-labs/skills | Core |
| frontend-ui-engineering, api-and-interface-design, security-and-hardening, constraint-driven-development, source-driven-development, ci-cd-and-automation | addyosmani/agent-skills | Core |
| frontend-design | anthropics/skills | Core; marketing/landing pages only |
| web-design-guidelines | vercel-labs/agent-skills | Core; UI review. Not bundled (no license); downloaded at install |
| vercel-react-best-practices, vercel-composition-patterns | vercel-labs/agent-skills | When React/Next is detected |
| supabase-postgres-best-practices | supabase/agent-skills | When Postgres is detected |
| supabase | supabase/agent-skills | When Supabase is detected |

Ask-first (offered by skill-scout, not auto-installed): `graphify` (graphify-labs/graphify, 17.4K installs; Socket PASS, Snyk MEDIUM) — needs Python 3.11+ and uv; description claims every codebase question, so only worth it on large repos. `archify` (tt-a1i/archify, 204.5K installs on skills.sh, Apache-2.0) — interactive HTML map; offered when the user asks for a diagram or adopt finds an unfamiliar multi-component codebase; `archify-pr` is not installed; pages only when asked (2026-12-14). `fast-anything` (el4cteo/fast-anything on skills.sh, Apache-2.0 or MIT) — proof-gated profiling and private-copy trials; needs Node 24.14+; offered on measured slowness; install `fast-anything` only (not companion skills); gitignore `.fast/`; kit `performance` still owns the workflow; CLI not bundled (2026-12-21).

Considered and not added: dead-code / knip skills on skills.sh (≤4K installs, unknown authors; covered by `dead-code`). Considered and not added (low installs, unknown authors; covered by kit skills instead): zod validation, twelve-factor, postgres-migrations, api-pagination skills on skills.sh.

Rejected: `webapp-testing` (anthropics/skills) — Socket audit flagged CRITICAL (`shell=True` subprocess helper); removed. Some installed skills carry MEDIUM Snyk warnings; reviewed and kept.

## External ideas (rewritten, not copied)

Credit for each idea goes only to that source. Keep [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) in sync when you add a row.

| Source | License | Idea used |
|--------|---------|-----------|
| [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) | MIT | Lazy-senior decision ladder, smallest complete change, never-cut list, and reply skipped/risk lines (in `GLOBAL.md` **Code** / **Communication**, and `AGENTS.block.md`) |
| [affaan-m/ECC](https://github.com/affaan-m/ECC) | MIT | Verification before "done"; continuous learning; agent roles (in `verify`, `learn`, `agents/*.md`) |
| [DenisSergeevitch/agents-best-practices](https://github.com/DenisSergeevitch/agents-best-practices) | MIT | Bounded repair loop: retry only clear in-scope failures, stop on repeats (in `verify`, `execute`) |
| [EveryInc/compound-engineering-plugin](https://github.com/EveryInc/compound-engineering-plugin) — `ce-compound` | MIT | Capture only verified lessons (in `learn`, `compound`) |
| [bmad-code-org/BMAD-METHOD](https://github.com/bmad-code-org/BMAD-METHOD) | MIT | Requirements and architecture artifacts before code (in `kickoff`); BMad trademarks stay with BMad Code, LLC |
| [vercel-labs/skills](https://github.com/vercel-labs/skills) — `find-skills` | MIT | Search skills.sh, prefer trusted/high-install sources, ask otherwise (in `skill-scout`) |
| [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) — `constraint-driven-development` | MIT | Never lower the quality bar (in `quality-gate`) |
| [truefoundry/trueforge](https://github.com/truefoundry/trueforge) | MIT | Sandbox secrets stay in the harness; deferred tool schemas; large tool results kept out of context; aggregates computed in code (in `ai-features`, `architecture`). Runtime not bundled |
| [ag-ui-protocol/ag-ui](https://github.com/ag-ui-protocol/ag-ui) | MIT | Streamed agent output and tool payloads are untrusted; an action is approved only after the user approves it (in `ai-features`, `frontend`, `security-review`). Protocol and SDKs not bundled |
| [EL4CTEO/fast-anything](https://github.com/EL4CTEO/fast-anything) | Apache-2.0 or MIT | Private-trial edits; a win needs checks, matching output, and a speedup clear of noise; report time with memory; keep undo (in `performance`). CLI and skill ask-first only |
