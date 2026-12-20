# Project guide

This folder is the project's memory. The agent reads it before working, and updates it when decisions change. You do not need to remember the process — ask the agent **"what next?"** at any time (the `guide` skill).

## Files

| File | What it holds |
|------|---------------|
| `product.md` | Users, problem, non-goals, success metrics, glossary |
| `requirements.md` | Feature list with priorities, assumptions, plus the client's original words |
| `architecture.md` | System shape, tenancy, auth, AI features when the product calls models, decisions |
| `data.md` | Entities, migrations, backups (if the product stores data) |
| `security.md` | Roles, secrets, threats |
| `ops.md` | Exact run, test, and lint commands; environments |
| `backend.md` | API conventions, background jobs, caching, rate limits (if there is a server or API) |
| `ui.md` | UI stack, screens, and UI conventions (if there is a UI). Visual rules live in repo-root `DESIGN.md` when the product has screens |
| `ml.md` | Datasets, base model, training runs, evals, model artifacts (if the project trains or fine-tunes a model) |
| `tracker.md` | All work items and readiness gaps; Checkpoint holds Findings (research not yet a decision) and Errors (failed attempts) |
| `preferences.md` | How the team and client want things done (updated automatically) |
| `learnings.md` | Verified lessons, one sentence each (updated automatically; old versions in `learnings-archive/`) |
| `maturity.yml` | Current stage and readiness score |

The files marked "if" are created only when the project has that part, and added later when it gains one. A section that doesn't apply says `n/a — <reason>`; don't delete its heading, or it comes back on the next update. The checks in `maturity.yml` are fitted to this project the same way: the wording follows its screens, accounts, data, and scale, and a check stays `n/a` only while that part cannot exist. Architecture, the deploy checklist, and the security role columns follow those same parts. A scale number the client has not given stays marked `assumed`.

Feature specs go to `docs/features/`, implementation plans to `docs/plans/`, lessons to `docs/solutions/`.

## Stages

| # | Stage | Say this to the agent |
|---|-------|-----------------------|
| 0–1 | Intake & discover | "Kick off a new project with these requirements: …" or "Adopt this existing project" |
| 2 | Spec | "Design the [feature] feature" |
| 3 | Architecture & data | "Decide the architecture" |
| 4 | Plan | "Plan the [feature] implementation" |
| 5 | Build | "Execute the plan" |
| 6 | Verify | "Verify against the spec" |
| 7 | Harden | "Is this ready for clients?" |
| 8 | Ship | Run `/deployment` |
| 9 | Learn | "Remember this" (one lesson → `learn`) or "Write up how we solved this" (full write-up → `compound`) |

The agent checks each stage's exit conditions (GLOBAL.md "Project Stage Machine") before moving on. A part this project does not have is `n/a — <reason>`, and that counts as met for the exit check. Readiness levels, lowest to highest: prototype → demo → client-mvp (real users; the usual target) → production. In Codex or other tools without slash commands, name the skill in plain words ("use the deployment skill").

## Rules that protect you

- Nothing ships until P0 checks pass with evidence.
- Auth, tenant isolation, migrations, secrets, and releases need your explicit approval.
- If a stage is skipped, it is recorded as a risk in `maturity.yml`, not forgotten.
