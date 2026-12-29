---
name: kickoff
description: >
  Start a new project from client requirements, a problem statement, or an idea. Triggers on: "start a new project", "kick off a new project", "here are the client requirements", "build a product for", "greenfield project". Do NOT use for: a repo with real code (adopt) or one feature (feature-design).
---

# Kickoff

Turn raw requirements into a filled `project_context/`. Owns stages 0–1 and drafts stage 3 inputs ([Stage Machine](../PLAYBOOK.md#project-stage-machine)). Writes context files only; never product code.

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`. Read [GLOBAL.md](../GLOBAL.md) if not in context.
2. Request fits another skill → stop, name it, hand off. Production outage → `/incident-response`. Release readiness → `/deployment`.
3. Real application code exists → **adopt**. `product.md` already complete → **guide**. Only exploring ideas → **brainstorm**.

Input: text after the skill name + context (requirements, file, notes, one-line idea). Empty → ask: "Paste the client requirements or describe the problem in a few sentences."

## Rules

1. Save the raw input verbatim before anything else.
2. **Ask in at most two rounds.** Group what is missing (up to 4 questions a round), each with concrete options and a recommended default. No answer or "you decide" → take the default, mark it `assumed`, and go on.
3. Every feature is P0, P1, or Later. All-P0 is not done.
4. Agree the target maturity level before architecture; ask it in the same rounds.
5. Defaults apply only to parts the product has: modular monolith when there is a server; one relational DB when it stores data; managed auth when there are user accounts. A stated requirement can replace a default. Microservices need a written reason.
6. Unknown → write `Unknown — ask [who]`. Never invent.

## Workflow

### Phase 1: Set up

1. `project_context/` missing or incomplete → copy each missing core file from `templates/project_context/` next to this SKILL.md (works from a project or a global `~/.agents/skills/` install): every template except `ui.md`, `backend.md`, `data.md`, `ml.md`, which Phase 5 adds only if the product has that part. The templates are shared blank forms: write only in the project's copies, at its repo root. Never overwrite an existing file; an existing `.md` only gets the template `## ` sections it lacks, appended empty at the end. Every file named below lives in `project_context/`, except repo-root `DESIGN.md`.
2. Paste the raw input verbatim into `requirements.md` → **Raw input**, with date and source.
3. In `maturity.yml` set `stage: 1`, `stage_name: discover`.

### Phase 2: Discover → `product.md`

Ask only what the raw input lacks **and** changes what gets built. Write the files once, after the answers.

| Topic | Fills |
|-------|-------|
| Users and roles? | Users & roles |
| What problem, and what changes for them? | Problem, outcome |
| One customer org or many sharing the system? | Tenancy (feeds architecture) |
| Expected users and peak concurrent requests (order of magnitude; unknown → write 20–50 active users, all online at once, and mark the number `assumed`) | Scale assumptions |
| What is explicitly out? | Non-goals |
| How will the client judge success? | Success metrics |
| Deadline, stack, hosting, compliance, budget | Constraints |

### Phase 3: Features → `requirements.md`

1. Draft the feature list from raw input + discovery.
2. Propose a priority for each and let the user correct the list in one go: **P0** (product fails without it), **P1** (needed soon), **Later**.
3. Record cut/deferred features with the reason.
4. Order the P0s into slices in `tracker.md`: slice 0 (foundation) first, then riskiest first ([MVP path](../PLAYBOOK.md#mvp-path)).

### Phase 4: Target readiness → `maturity.yml`

Ask which level comes first:
- **demo** — sample data for client demos; no real users
- **client-mvp** — real users and data, limited scope; tests and CI mandatory; auth when there are accounts; tenant isolation when more than one customer shares the system
- **production** — at scale; adds monitoring, rollback, and load evidence; tested backups when it stores data

Real people (e.g. a team of 20–50) with real data → recommend **client-mvp**. Write `target_level`.

### Phase 5: Draft architecture inputs

Pre-fill drafts with open questions; mark every unconfirmed choice `Draft — confirm in architecture`. Product shape unclear from Phases 2–3 (screens? server or API? stored data? training or fine-tuning a model?) → ask before creating `ui.md`, `backend.md`, `data.md`, or `ml.md`; create from the template only the ones that apply, and say which were skipped and why.
- `architecture.md` — components and shape from the parts this product has; tenancy from Phase 2, or `n/a — one customer`; auth `n/a — no user accounts` when there are none; AI features `n/a — no model calls` when the product calls none
- `security.md` — role columns from `product.md` Users & roles; auth approach and sensitive data, or `n/a — no user accounts`
- `ops.md` — commands empty until the stack exists; hosting constraints. Migrate, Load test, and Eval say `n/a — <reason>` when that part is absent
- `data.md` — main entities and relationships, if it stores data
- `backend.md` — stack and API conventions if known, if there is a server or API
- `ui.md` — main screens, if there is a UI. Also copy `templates/DESIGN.md` to the repo-root `DESIGN.md` when it is missing. Fill only visual choices already confirmed; leave the rest for **frontend**. Link it from `ui.md` → Design system. Never overwrite an existing `DESIGN.md`.
- `ml.md` — datasets and base model, if it trains or fine-tunes a model (**ai-features** Phase 6)

Then fit `maturity.yml` checks to this project with the rules in **maturity-gate** Phase 1, and set `checks_fitted: true`. Do not score levels here.

### Phase 6: Skills for the stack

Core skills came with the installer. Stack known (now if fixed by the client, else after **architecture** in stage 3) → run **skill-scout**.

### Phase 7: Close the stage

1. Exit check: `product.md` has users, problem, non-goals, success metrics.
2. Met → set `stage: 2`, `stage_name: spec`.
3. Show one short summary: decided, assumed, open. One confirmation covers all drafts; confirmed ones lose the `Draft` marker.
4. Next: build slice 0 by the [MVP path](../PLAYBOOK.md#mvp-path). **architecture** or **feature-design** first only for a decision that is still open and costly to undo.

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **adopt** | Code already exists |
| **brainstorm** | Too fuzzy to list features |
| **architecture** | Drafts need decisions (stage 3) |
| **feature-design** | Spec the first P0 (stage 2) |
| **guide** | User asks what next |
| **skill-scout** | Stack decided (Phase 6) |
| **learn** | User states preferences |

## Anti-Patterns

- Paraphrasing raw requirements instead of saving them
- One question per message when several could go together; asking what a default can settle
- Specs and plans for every feature before the first one runs
- Everything P0
- Microservices or a vendor without a stated requirement
- Product code or scaffolding during kickoff
