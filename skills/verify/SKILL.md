---
name: verify
description: >
  Prove a claim, fix, or spec with evidence from a real run. Triggers on: "verify this", "prove it works", "did this fix it", "does this meet the spec", "show me evidence", "check against acceptance criteria". Do NOT use for: vague quality claims, or finding a cause (debug).
---

# Verify

Prove or disprove that code matches spec AC, plan units, or a measurable claim. Output: evidence and a verdict. Use after **execute**, before merge, or on request.

## Phase 0: Routing Gate

Announce `Active skill: <name> — <one-line goal>`. Different skill fits → stop, name it, hand off. Outage → user runs `/incident-response`; release readiness → `/deployment`. Read [GLOBAL.md](../GLOBAL.md) if not in context.

- Broken code / errors in logs → **debug** first, then verify the fix.
- No spec, plan, or falsifiable claim → ask what to verify against. Never invent criteria. Subjective claim ("cleaner code") → not this skill.
- PR-style feedback without evidence → **code-review**.

## Rules

1. Each check = condition + command + expected outcome.
2. Run it and capture output. Never "should work."
3. Map each AC/plan item to code location + proof + result.
4. Same test command, env, and artifact the team ships with; take commands from `project_context/ops.md` when present.
5. Reuse a `PASS` from this session when its code has not changed since. Per check `PASS` | `FAIL` | `INCONCLUSIVE`; overall `VERIFIED` | `NOT VERIFIED` | `BLOCKED` ([Done loop](../GLOBAL.md#done-loop) words). A checked plan Progress box is not a PASS.
6. **Numbers trace to their source** (report, dashboard, export, total, migration count): recalculate each key figure a second way from the source data, compare row counts, and open a few source rows, including the largest and an odd one (empty, duplicate, refund). Name the rows and source checked. Re-running the same query proves nothing. Mismatch → FAIL; source not reachable → INCONCLUSIVE.

Sources, in order: `requirements.md` → **Acceptance criteria**, or `docs/features/*-spec.md` (AC **Proof:** lines) → `docs/plans/*-plan.md` (unit **Verify** steps, **Covers:** AC ids) → user claim (must be falsifiable).

## Workflow

### Phase 1: Build check list

| ID | Criterion / claim | Proof (command or test) | Expected evidence |
|----|-------------------|-------------------------|-------------------|
| AC-F3-1 | ... | `pytest ...` / `curl ...` | ... |

Minimum P0: happy path, main error path, auth if applicable. No **Proof:** lines → derive from the **testing-strategy** validation matrix; note the spec gap.

### Phase 2: Run evidence

Per check: run the proof (or read the file for static checks) → keep decisive output lines → mark **PASS** | **FAIL** | **INCONCLUSIVE** (could not run — missing env, flaky, blocked). Never PASS without running an existing proof command.

### Phase 2b: Bounded fix loop (only when the user asked to build and verify)

User only asked to verify → do not fix; report and hand off. Otherwise (verify right after **execute**, same task):

1. Fix only clear, in-scope failures (cause visible in output, fix inside the plan's files). Else → **debug**.
2. Budget: [fix-loop budget](../GLOBAL.md#done-loop) — 3 fix rounds per task, counted across everyone who touches it; each round re-runs the failed check and what the fix affects. Repeated identical failure → **debug** once, then stop.
3. After the last fix, re-run the P0 checks whose code changed since they passed.
4. Inside **execute** → execute owns the budget; no second loop.
5. Log each attempt: number, change, result.
6. Budget used → **BLOCKED** with evidence and most likely cause. Never weaken a test, proof, or AC to pass.

### Phase 3: Traceability report

```markdown
## Verification: [spec or plan title]

**Overall:** VERIFIED | NOT VERIFIED | BLOCKED

| ID | Criterion | Proof run | Result | Notes |
|----|-----------|-----------|--------|-------|
| AC-F3-1 | ... | yes | PASS | ... |
| AC-F3-2 | ... | yes | FAIL | expected 403, got 200 |

### Fix attempts (only if Phase 2b ran)
| Check | Attempt | Change made | Result |
|-------|---------|-------------|--------|

### Gaps
- [Unmet AC or missing proof]

### Next steps
- FAIL → **debug** or **execute** (fix) then re-run **verify**
- PASS all P0 → **quality-gate**, then **code-review** (+ **security-review** for high-risk)
- Ready to ship → user invokes **`/deployment`**
```

### Phase 4: Handoff

Any P0 **FAIL** → never recommend merge or deploy. All P0 **PASS** → **quality-gate**, then **code-review**; high-risk (auth, migrations, large feature) → also **security-review**.

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **debug** | Proof fails; cause unknown |
| **execute** | Fix needed to meet AC |
| **testing-strategy** | Proofs missing |
| **feature-design** | AC not executable |
| **code-review** | All P0 verified |
| **integration** | Boundary/contract proofs |
| **quality-gate** | All P0 verified — lint, types, dead code, scans |
| **security-review** | High-risk (auth, tenant data, payments) |
| `/deployment` | All P0 verified + review done |

## Anti-Patterns

- Verifying from memory
- PASS on unit tests when AC requires integration/E2E
- Leaving failed checks out of the overall verdict
- "Looks good" without mapped AC
- Looping past the budget, or editing tests/AC to pass
