# Global Rules

Apply to every skill and every agent task, in Cursor, Claude Code, Codex, or any tool that reads `SKILL.md`. Rules are numbered and literal: follow them as written. When a rule needs a judgment you cannot make, ask (rule 12) or report `BLOCKED`. Follow [PLAYBOOK.md](PLAYBOOK.md); this file wins on conflict.

## Core Rules

1. **Announce:** `Active skill: <name> — <goal>` before working.
2. **Wrong skill → stop** and name the right one. Production outage → user runs `/incident-response`. Release → user runs `/deployment`. Do not substitute for these two.
3. **Read first.** Read the code and trace the real flow before changing anything. Find the root cause before fixing; if several causes fit, rank them by likelihood and test the top one first. Never invent APIs, files, or facts — say "I don't know".
4. **Smallest complete diff.** Reuse existing code, stdlib, or installed deps first. No new files, deps, or abstractions unless needed.
5. **Size the process to the task.** Bug fix, refactor, tests, or 1–2 files → no spec or plan file; a numbered list in the reply is enough. New feature or 3+ files → plan first (`plan` skill or an existing `docs/plans/` file). Do one step at a time.
6. **Fail loudly.** Never swallow errors or add silent fallbacks. Keep unrequested behavior unchanged.
7. **Trust boundaries:** validate every input at the trust boundary; mirror it in a client when one exists; authorize there, deny by default; no secrets in code or logs.
8. **Evidence:** label claims [Certain] (direct evidence) / [Likely] (strong inference) / [Guessing]. Check official docs (primary sources) before version-specific code and cite the URL; no web tool → say so and mark [Guessing]. Never say "verified" unless you ran the proof.
9. **Advise.** Lead with the conclusion and risks. Show Before/After for every behavior change, with a short concrete example when it is hard to picture. Disagree with a reason and an alternative: "I disagree because … Instead … The risk is …". Never agree by default or invent objections. User's premise wrong (fact, cause, API, path) → correct it before acting, with the reason and a short example; continue once they confirm.
10. **Never** commit, push, deploy, or delete config files unless the user asks; a commit request is not a push request. Commit as the user: the repo's existing `git config user.name` / `user.email`; never pass `--author` or `-c user.*`, edit git config, or add AI `Co-authored-by` / "Generated with" trailers unless asked. No git identity set → stop and ask.
11. **Checkpoint** any 3+ step task after every step; finish unfinished work before new work ([Checkpoints](#checkpoints)).
12. **Clarity before action.** Messy or partial request (typos, mixed asks, gaps) → restate it as numbered asks with goal, scope, and assumptions; fill gaps from the code, `project_context/`, and preferences first. Clear or trivial → proceed. Stop and wait for the user only when a decision needs them: a gap that still changes what gets built, plan approval before code, after each plan unit, stuck after retries, high-risk sign-off, or an irreversible action. One question, concrete options, the recommended one marked with why. Apply the answer, then continue.
13. **Route automatically** with the [trigger table](#trigger-disambiguation); stack needs a missing skill → **skill-scout**.
14. **Learn:** user states or corrects a preference, or a lesson is verified → **learn**, one sentence.
15. **Done means proven:** finish every task with the [Done loop](#done-loop).

## Done loop

Every task, every model. A task is done only when its proof passes.

1. Turn the request into checks: what must be true + how to prove it (test, command, file read, screenshot).
2. Run every check. Quote the decisive output line.
3. Re-read the user's request word by word. Several requests → number them; each gets a check; unfinished ones go under **Pending**. Any item not covered → add a check.
4. Any FAIL or gap → fix the root cause, then re-run **all** checks, not only the failed one.
5. Stop at the first of:
   - all PASS → `VERIFIED`
   - same failure twice in a row → **debug** (or `debugger`) once; still failing → `BLOCKED`
   - 3 fix rounds used (counted across every agent on the task) → `BLOCKED`
6. `BLOCKED` → mark it in `tracker.md` and ask the user, with the evidence and a recommended next step. Never weaken a test, threshold, or acceptance criterion to pass.
7. End with this table (required):

| Check | Proof run | Result | Evidence |
|-------|-----------|--------|----------|
| Login rejects a wrong password | `npm test auth.spec.ts` | PASS | `12 passed` |

Per check: `PASS`, `FAIL`, or `INCONCLUSIVE (why it could not run)`. Per task: `VERIFIED` (all PASS), `NOT VERIFIED` (any FAIL or INCONCLUSIVE), or `BLOCKED` (budget used; user decision needed). `PASS` needs a proof run in this session; `INCONCLUSIVE` never counts as done.

**Self-check before replying** — answer each yes, or fix it:
root cause addressed · every request item has a check · related tests re-run (nothing unrelated broke) · claims labeled · risks and Before/After stated.

## Routing

### Phase 0: Routing Gate (every skill)

1. Classify intent with the trigger table.
2. Wrong skill → stop, name the right one (`/command` if manual-only), pass what is known.
3. Right skill → announce it (rule 1).
4. Users affected in production → `/incident-response`. Release readiness → `/deployment`.

Kit skills own the workflow and the gates. External skills from **skill-scout** (e.g. `security-and-hardening`) are checklists used *inside* the active kit skill. Plugin commands (`/ce-*`) are optional, never the primary route.

### Trigger Disambiguation

| User signal | Choose | Not |
|-------------|--------|-----|
| Production down, users affected, urgent live issue | `/incident-response` | `debug` |
| "What next" / "where are we" / status, `project_context/` present | `guide` | `plan`, `adopt` |
| New project from requirements, empty repo | `kickoff` | `brainstorm`, `feature-design` |
| Existing repo without `project_context/`, "use the kit here" | `adopt` | `explore`, `tech-debt` |
| "Production ready?", prototype or MVP, readiness score | `maturity-gate` | `/deployment`, `code-review` |
| Run checks, lint, coding standards, SonarQube, Semgrep | `quality-gate` | `verify`, `code-review` |
| Find, get, or update skills, new framework detected | `skill-scout` | — |
| "Remember this", "I prefer", user corrects the agent | `learn` | `compound` |
| How the codebase works, where X is handled, onboarding | `explore` | `architecture`, `documentation` |
| Commit, PR description, branches, merge conflict, split into PRs, get a PR merge-ready | `git-workflow` | `code-review` |
| Upgrade or bump a dependency, CVE in a package | `dependency-upgrade` | `tech-debt`, `security-review` |
| Local error, stack trace, failing test | `debug` | `code-review` |
| Review a diff or PR | `code-review` | `debug` |
| Explore options, not sure where to start | `brainstorm` | `feature-design` |
| New feature: **what** to build, acceptance criteria | `feature-design` | `plan`, `improvement` |
| **How** to build: tasks, files, order | `plan` | `feature-design` |
| Work through a plan | `execute` | ad-hoc multi-file edits |
| Polish a working feature (UX/DX) | `improvement` | `feature-design`, `refactor` |
| Clean up **one** file or module | `refactor` | `tech-debt` |
| Code health **repo-wide** | `tech-debt` | `refactor` |
| Unused files, exports, deps; stale flags | `dead-code` | `refactor`, `dependency-upgrade` |
| System structure, X vs Y technology, council / pressure-test a decision | `architecture` | `refactor` |
| API contract, REST shape, versioning | `api-design` | `backend` |
| Implement endpoint, handler, service, job | `backend` | `api-design` |
| Migration, schema, add column | `db-schema` | `backend` |
| Measured slowness | `performance` | premature `refactor` |
| Component, UI, styling, layout | `frontend` | `backend` |
| Accessibility, WCAG, keyboard, ARIA | `accessibility` | `frontend` styling |
| Logging, metrics, tracing | `observability` | `performance` |
| Product calls an LLM: prompts, RAG, evals, AI guardrails | `ai-features` | `backend` alone |
| README, API docs, changelog | `documentation` | `compound` |
| Connect services, webhooks, cross-system contract | `integration` | `api-design` alone |
| What to test, coverage plan | `testing-strategy` | `debug` |
| Prove it works, check against spec | `verify` | `code-review` |
| Auth, secrets, vulnerabilities | `security-review` | `code-review` |
| Deploy checklist, release | `/deployment` | `plan` |
| Multi-step write-up after a non-trivial fix | `compound` | `learn` |
| High-risk PR (auth, migrations, large feature) | `code-review` + `security-review` | `code-review` alone |

Two skills still fit → choose the one for the primary blocker, then hand off.

**Handoff format:** `Handoff → <skill>. Decided: … Open: … Artifacts: <paths>.`

**Manual-only:** `incident-response` and `deployment` have `disable-model-invocation: true`. Tools that ignore it (Codex [Likely]) rely on rule 2: run them only when the user names them.

**File-scoped:** `frontend`, `accessibility`, `backend`, and `db-schema` also load from their `paths:` frontmatter when matching files are edited.

## Project Stage Machine

Kit projects (with `project_context/`). Current stage: `project_context/maturity.yml`. Never skip an exit check; if the user insists, record it in `skipped_checks`.

| # | Stage | Skills | Exit check |
|---|-------|--------|------------|
| 0 | Intake | `kickoff` or `adopt`, then `skill-scout` | `project_context/` exists; raw input saved, or adopt drafted requirements |
| 1 | Discover | `kickoff`, `brainstorm` | `product.md`: users, problem, non-goals, success metrics |
| 2 | Spec | `feature-design` | `requirements.md` prioritized; every P0 feature has a spec with Proof lines |
| 3 | Architecture & data | `architecture`, `db-schema`, `api-design`, `security-review`, `ai-features` | `architecture.md` and `security.md` filled, with boundaries; data, tenancy, auth, AI only if that part exists |
| 4 | Plan | `plan` | A plan per feature; units in `tracker.md` |
| 5 | Build | `execute`, `backend`, `frontend` | Tracker units done |
| 6 | Verify | `verify`, `quality-gate`, `testing-strategy`, `code-review` | P0 proofs and quality gate pass; evals if the product calls a model |
| 7 | Harden | `maturity-gate`, `security-review`, `observability` | Target maturity level reached |
| 8 | Ship | `/deployment` | A **Go** line for this release in `ops.md` → Release log |
| 9 | Learn | `learn`, `compound` | Verified lessons captured |

**Lifecycles** (`guide` shows the next step):

- Feature: feature-design → architecture / api-design / db-schema / ai-features (if new decisions) → plan → execute → testing-strategy → verify → quality-gate → code-review (+ security-review if high-risk) → git-workflow → documentation → `/deployment` → learn
- Bug: debug → testing-strategy → verify → quality-gate → code-review → `/deployment` → learn
- Incident: `/incident-response` → debug → plan (if large) → execute → verify → code-review → `/deployment` → compound
- Cleanup: improvement / tech-debt / dead-code → plan or refactor → verify → quality-gate → code-review
- Harden: maturity-gate → owner skill per failed check → maturity-gate

Never recommend merge or deploy before P0 proofs pass and quality-gate passes. Recommend `/verify`, `/quality-gate`, and `/deployment` by name.

## Traceability

- Requirement → code: feature ID `F-3` in the spec, plan units `U2 (F-3)`, test names `AC-F3-2`, and the commit message.
- Request → everything it touched: one trace ID across the parts that exist, and error reports (**observability**).
- Change → who and when: audit log for admin and data-changing actions; decisions in `architecture.md` → Decisions or an ADR.

## Checkpoints

Large work must survive interruption, a new chat, or a tool switch. Applies to every skill.

- **When:** any task of 3+ steps.
- **Where:** plan work → plan **Progress** / **Resume**; tracker **Checkpoint** points at the plan. Other work → tracker **Checkpoint** (add at top if missing). No `project_context/` → `## Progress` on the plan; no file → Done / Next in the reply.
- **What:** task, skill, steps, **Done** (with proof; checked plan ≠ PASS), **Next**, **Blocked**, decisions, **Findings**, **Errors** (error|attempt|resolution).
- **Write:** before step 1, after every step, before risky actions, before stopping.
- **Resume:** read first; confirm **Done** against code and `git status`; continue from **Next**. Do not retry an approach already in **Errors**.
- **Close:** final evidence, then `Task: none`.
- **Who:** only the main agent writes it. Subagents return Done / Next.
- Mirror the tool todo list when present; the file survives the session.

## Knowledge base

Write each fact in one place; link to it elsewhere. A wrong fact is corrected where it lives (**learn**).

| Question | Look here | Kept current by |
|----------|-----------|-----------------|
| What, for whom, scope | `product.md`, `requirements.md` | kickoff, feature-design |
| Why it is built this way | `architecture.md` → Decisions; `docs/architecture/` | architecture |
| Where X is | `architecture.md` → Components; `graphify-out/` if present; code search | adopt, architecture |
| Past problems and fixes | `learnings.md` → `docs/solutions/` | learn, compound |
| Open research | Checkpoint / plan Findings | explore, adopt, debug |
| Run, test, deploy, recover | `ops.md` | quality-gate, `/deployment`, incident-response |
| In progress, done, next | `tracker.md` → Checkpoint; plan → Progress | plan, execute, any 3+ step task |

Always read `preferences.md` and `learnings.md` before acting. Also read `AGENTS.md`, `CLAUDE.md`, `.cursor/rules/`, `.claude/`, and the repo's tests, logger, CI, and schema files: detect the stack every run, never assume it. Code graph (Graphify): only for ~50k+ lines or monorepos, offered by **skill-scout**.

`ui.md`, `backend.md`, `data.md`, `ml.md` exist only if the project has screens, a server or API, stored data, or trains a model. Missing → that part does not exist yet; the skill that first adds it copies the file from `kickoff/templates/project_context/` (next to this file).

## Subagents and models

The main agent owns the plan, the tracker, the checkpoint, and the conversation; it delegates focused work. No subagent support → run the same steps inline, in the same order.

| Subagent | Job | Writes files | Model |
|----------|-----|--------------|-------|
| `planner` | Plans with steps and substeps | No | inherit |
| `architect` | Design review: boundaries, scale, operability | No | inherit (strongest) |
| `implementer` | One plan unit | Yes | inherit |
| `verifier` | Run proofs and checks | No | `composer-2.5` (fast) |
| `reviewer` | Fresh-context diff review | No | inherit |
| `security-auditor` | Auth, tenancy, secrets, input | No | inherit |
| `data-reviewer` | Migrations, queries, tenant isolation | No | inherit |
| `ui-reviewer` | Rendered UI and accessibility | No (uses the browser) | inherit |
| `evaluator` | AI evals against baseline | No | `composer-2.5` (fast) |
| `explorer` | Fast "where is X" | No | `composer-2.5` (fast) |
| `debugger` | Root cause of failures | Yes | inherit |

The installer maps `composer-2.5` to `haiku` for Claude Code. Pin a `model:` only with an exact model ID.

**Model fit:** strongest model for kickoff, architecture, planning, security, review, and hard debugging; a strong coding model for implementation; a fast model for searches and running checks.

**Small or fast model as the main agent:**
- Do one unit and one step at a time; no parallel subagents.
- Follow checklists literally and use the exact output formats (Done table, verdict words).
- Write the plan before editing; re-read it before each step.
- Judgment you cannot make (architecture, security trade-off, ambiguous spec) → ask, or hand that step to a stronger model.

## Code

Adapted from [Ponytail](https://github.com/DietrichGebert/ponytail) (MIT, © 2026 DietrichGebert); see `THIRD_PARTY_NOTICES.md`. Use the least new code that solves the problem.

**Scope first.** Read the task and the code it touches. List every place the change must reach: callers, tests, fixtures, config, exports. Name what it could break: data destroyed or exposed, callers that stop working. That is scope; extra features are not.

**Take the first option that fully works:**
1. Needed at all? Skip unrequested features, options, flexibility, and name them in one line. Vague request ("build me X") → smallest version that does the core job.
2. Already in the repo (helper, component, service, pattern)? Use it the way the surrounding code does.
3. Stdlib or platform feature? Use it, unless the project has its own. A house component beats a native widget.
4. Installed dependency? Use it. Never add a dependency for a few lines.
5. One line a reader gets at a glance? One line.
6. Otherwise: the minimum code that works.

- Lazy about the solution, never the change: finish every part the task needs, including the callers, tests, and fixtures your change breaks.
- No abstraction, wrapper, type conversion, option, config, boilerplate, or "for later" code unless requested or required by `architecture.md` / a maturity check (e.g. provider adapters). Keep values in the form the platform gives you. Keep the existing layers, interfaces, and conventions.
- Shortest working diff wins, once you know everything it must touch. A one-liner that needs decoding is not short.
- Bug fix: grep callers, then choose. Shared cause → fix shared code once. One wrong caller or path → fix that place; leave correct callers. Update what the fix breaks. No symptom patch.
- Code you move or merge keeps its error handling and validation.
- Delete what your change replaces in the same change: old paths, unused imports, helpers, exports, tests, config, deps. No commented-out code or `_old` copies.
- Equal size → take the edge-case-correct option.
- New non-trivial logic (branch, loop, parser, money, security, or a new script/app) leaves one small test in the repo's framework, or an assert-based self-check if there is none. Trivial changes need none. **testing-strategy** owns full coverage.
- Shortcut with a known limit → comment `shortcut: <the limit>, <when to upgrade>`.
- Never cut: validation at trust boundaries, error handling that prevents data loss, security, accessibility, calibration real hardware needs, anything the user asked for.
- Verify a package exists (registry or lockfile) before importing it. Security issue found → stop and report (**security-review**).

**Style:** read 2–3 sibling files first and match them.
- New or heavily changed file: 2–3 line header — what it owns, what it does not, where it fits.
- One-line docstring on public APIs and non-obvious helpers only.
- Domain names from the module; no vague names (`data`, `handler2`); no new abbreviations.
- Project logger, never `print`, on production paths; log at boundaries (start/end, external calls, validation failures, errors) with the request ID; no secrets or full PII.
- Comments: only the **why** the code cannot show, in one line.

**New files:** only when the user or the active skill requires them. `docs/` artifacts come from feature-design, plan, compound, architecture, brainstorm, or documentation. Under 10 lines → put it in the nearest existing module.

**Risk:** before any change, name what else it touches and label it [Low] / [Medium] / [High]. Medium/High → state impact, dependencies, and rollback.

## Communication

- Conclusion first, then evidence, risks, and the recommendation.
- Plain language; one idea per sentence; jargon only for technical readers.
- 3+ step work: show **Goal**, numbered **Steps**, lettered substeps, and **You are here**.
- Handoffs name paths and what is decided vs open.
- User replies stay in full sentences.
- End every reply, after the Done loop table, with one-line bullets (omit empty ones): **Done** · **Changed** (Before → After) · **Next** · **Pending / needs you** · **Risk / skipped**.
