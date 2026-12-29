---
name: debug
description: >
  Root cause and fix for a bug, error, failing test, or wrong output. Triggers on: error messages, stack traces, "not working", "this is broken", "failing", "why is this", "fix this bug". Do NOT use for: review without a specific failure (code-review).
---

# Debug

Root cause before fix. Trace the full causal chain from trigger to symptom.

## Phase 0: Routing Gate

Announce `Active skill: <name> — <one-line goal>`. Different skill fits → stop, name it, hand off. Production affected with users impacted → stop; user runs `/incident-response`. Release readiness → `/deployment`. Read [GLOBAL.md](../GLOBAL.md) if not in context.

- General code-quality feedback → **code-review**.

## Rules

1. No fix until the causal chain has no gaps.
2. Verify with logs, tests, or runtime values; code shape alone lies.
3. One hypothesis at a time. No shotgun changes.
4. Predict each uncertain link. Fix works but prediction was wrong → you patched a symptom.
5. Stuck → name why: wrong mental model, environment, or design.

## Workflow

### Phase 1: Triage

1. Parse stack traces, test output, issue references.
2. Prior failed attempts mentioned → ask what was tried.
3. **Trivial fast-path:** obvious one-line cause → state cause + fix; ask fix now vs diagnosis only.

### Phase 2: Reproduce & Trace

1. **Get one command that shows the bug** before forming a theory: a test, a request to the running app, a script, or a browser step. It checks the exact symptom the user described, gives the same answer each run, and takes seconds. Run it and see it fail. Then cut inputs and steps while it still fails.
   - **Comes and goes** → make it fail more often (repeat only this trigger, run copies in parallel, tighten the timing) until a fix can be told from luck. Note the failure rate before and after.
   - **Cannot reproduce** → say so and list what was tried. Ask for one thing that would help: access, a log or recording with secrets removed, or permission to add temporary logging. No fix on a guess.
2. Check environment: branch, deps, env vars, stale build artifacts.
3. Trace backward from symptom to where state first became invalid.
4. Recent changes: `git log --oneline -10 -- <file>`

### Phase 3: Root Cause

1. List assumptions; mark verified vs assumed.
2. Rank hypotheses with file:line evidence.
3. **Causal chain gate:** Trigger → each step → symptom, no gaps.
4. Present root cause, fix, regression tests.
5. Offer: **Fix now** | **Diagnosis only** | **Rethink design** (→ **brainstorm** / **architecture** when design is wrong)

### Phase 4: Fix (if chosen)

1. Failing test first (or existing one).
2. Choose the fix from the cause. Shared cause → one fix in the shared code. One wrong caller or path → fix that place only. Then update every caller, test, and fixture the fix breaks. Do not change unrelated code.
3. Test passes and the Phase 2 command no longer shows the bug; run the related tests.
4. Self-review the diff.
5. On each failed attempt: append Error | Attempt | Resolution to the Checkpoint **Errors** (and the plan's **Errors encountered** when a plan is active). Do not retry the same approach unchanged.

## Output

```markdown
## Debug Summary
**Problem**: ...
**Root Cause**: ... (file:line chain)
**Fix**: ... (or diagnosis only)
**Tests**: ...
**Errors tried**: | Error | Attempt | Resolution |
**Confidence**: High | Medium | Low
```

## Cross-Skill Routing

| Skill | When |
|-------|------|
| `/incident-response` | Production outage; mitigate first |
| **testing-strategy** | Need regression tests |
| **plan** | Fix spans multiple files or systems |
| **code-review** | Fix ready for review |
| **compound** | Reusable lesson after non-trivial fix |
| **brainstorm** / **architecture** | Wrong design, not wrong logic |
| **integration** | Boundary or contract mismatch |
| **performance** | Slowness, not incorrectness |

## Anti-Patterns

- "Quick fix for now, investigate later"
- Changing multiple things to see if it helps
- Stopping at the first suspicious function
- Reading code to build a theory before the bug has been seen to fail
- Patching one caller when every caller shares the cause
- Changing a shared function when only one caller is wrong
