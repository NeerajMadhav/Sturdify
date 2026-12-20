---
title: Fit demo, MVP, and production checks to each project
status: done
created: 2026-12-14
source: user request to update readiness checks dynamically per project
---

# Fit demo, MVP, and production checks to each project

## Progress
- [x] U1 — maturity-gate owns the fit. `skills/maturity-gate/SKILL.md` Phase 1.
- [x] U2 — kickoff and adopt fit the checks once the project shape is known.
- [x] U3 — frontend, backend, db-schema, and ai-features re-fit when that part appears.
- [x] U4 — template comment, GUIDE, README, SOURCES.
- [x] U5 — `node bin/validate.mjs` OK; global install; live `.agents/skills` hashes match.

**Resume:** done. Task: none.

## Summary
The level names stay: prototype, demo, client-mvp, production. The starter checklist in `maturity.yml` is the same for every project today. After the project shape is known, each check is rewritten for that project's surfaces, users, and scale. A check whose subject cannot exist is marked `n/a` with a reason. Check ids stay. The safety bar does not drop.

## Implementation tasks

### U1. maturity-gate owns the fit
**Goal:** before scoring, fit `checks` to this project.
**Files:** `skills/maturity-gate/SKILL.md` (modify)
**Steps:**
1. Read `product.md`, `requirements.md`, and whether `ui.md`, `backend.md`, `data.md`, and `ml.md` exist.
2. Keep every existing id. Rewrite `check` so it names this project's P0 surfaces and the scale numbers in `product.md`.
3. Set `n/a` only when the subject cannot exist: no UI, no user accounts, no stored data, no AI feature, one customer, no personal data. Evidence is `n/a — <reason>`.
4. A part that now exists turns a previous `n/a` for that missing part back to `unknown`. Fitting never writes `pass`.
5. A stated requirement the template does not cover gets a new id `PRJ-1`, `PRJ-2`, at the level it belongs to. Never delete a template id.
6. Production scale checks stay. Change the number, do not skip zero-downtime or load evidence just because the first deploy is one instance.
**Verify:** skill text states these rules; file stays under 9 KB.

### U2. kickoff and adopt fit the checks
**Goal:** a new or adopted project does not keep the generic starter wording after its shape is known.
**Files:** `skills/kickoff/SKILL.md`, `skills/adopt/SKILL.md` (modify)
**Steps:**
1. kickoff: after Phase 5, run the fit from maturity-gate. Do not score levels yet.
2. adopt: run the same fit after the inventory, before maturity-gate scores.
**Verify:** both skills name the fit and when it runs.

### U3. A new part reopens checks
**Goal:** adding screens, a server, stored data, or model training does not leave the old `n/a` in place.
**Files:** `skills/frontend/SKILL.md`, `skills/backend/SKILL.md`, `skills/db-schema/SKILL.md`, `skills/ai-features/SKILL.md` (modify)
**Steps:**
1. When the skill creates the missing context file, run the maturity-gate fit again.
**Verify:** each skill says so in one sentence.

### U4. Say it where people read the levels
**Files:** `skills/kickoff/templates/project_context/maturity.yml`, `skills/kickoff/templates/project_context/GUIDE.md`, `README.md`, `SOURCES.md` (modify)
**Steps:**
1. Template comment: checks are fitted per project; ids stay.
2. GUIDE and README: one sentence that the checks follow the project.
3. SOURCES: one row for this change.
**Verify:** the four files contain the sentence; validator still parses maturity.yml.

### U5. Prove the kit still installs
**Files:** none
**Steps:**
1. `node bin/validate.mjs`
2. `node bin/install.mjs --global --tools cursor,codex --skip-external`
3. Confirm the live maturity-gate copy matches the kit.
**Verify:** validator OK; hash match.

## Out of scope
- Changing the level names or the stage machine
- Scoring a real product (this repo is the kit)
- Gap items not in this request: test set, lean templates, P0 pass/fail rows, plugins

## Handoff
- Build after approval: apply U1–U5 in order
- No commit unless asked
