---
name: performance
description: >
  Load when investigating or fixing performance issues, slowness, scalability, or load problems.
  Triggers on: "this is slow", "performance issue", "optimize this", "too many queries",
  "memory leak", "high CPU", "response time", "bottleneck", "N+1 problem", "make this faster",
  "load test", "many users", "concurrent requests", "handle traffic".
  Do NOT use for: premature optimization of code that isn't measured as slow.
---

# Performance

Measure first, optimize second.

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`. Read [GLOBAL.md](../GLOBAL.md) if not in context.
2. Request fits another skill → stop, name it, hand off. Production outage → `/incident-response`. Release readiness → `/deployment`.
3. No measured or clearly observed symptom → do not optimize; suggest measuring first.

Input: text after the skill name + context.

## Rules

1. Profile before guessing: timings, query counts, flame graphs, APM traces.
2. Fix the dominant cost (80/20), one bottleneck at a time.
3. Tests still pass.
4. Every cache documents TTL, invalidation, accepted staleness. Against stampedes: TTL jitter (±10–20%) so many keys don't expire at once, and one rebuild per hot key (request coalescing, or a lock in the shared cache).
5. Prove gains with before/after numbers on the same workload. A win needs all three: project checks pass, output matches the baseline, and the speedup is clear of measurement noise. Inconclusive is not a win — do not apply that patch.
6. Report time saved and memory cost together. Keep an undo path (revert commit, feature flag, or tool undo).

## Workflow

### Phase 1: Baseline

1. Define the slow scenario (endpoint, page, job).
2. Measure p50/p95 latency, QPS, query count, memory, CPU.
3. Reproduce consistently.

### Phase 2: Diagnose

Use logs, EXPLAIN, browser perf tab, or APM.

| Symptom | Likely causes |
|---------|----------------|
| Slow API | N+1 queries, missing index, sync external calls |
| High CPU | Hot loops, serialization, regex, compression |
| Memory growth | Leaks, unbounded caches, large in-memory collections |
| Slow frontend | Bundle size, render thrashing, layout shift |

### Phase 3: Fix

1. Smallest change that hits the measured bottleneck. Prefer a private trial copy (branch, worktree, or a proof tool) before editing the shared tree. Schema/index → **db-schema**. Structural → **architecture**.
2. Re-measure with the same baseline. Apply to the real tree only after the win criteria in rule 5. If timing sits inside noise, leave it inconclusive and stop.
3. Document trade-offs (memory for speed, staleness for cache) and how to undo.
4. Measured local command with repeatable output, and the user wants proof-gated trials → **skill-scout** may offer [Fast Anything](https://github.com/EL4CTEO/fast-anything) (ask first). Kit rules still own the workflow; the tool is optional.

### Phase 4: Load testing (only when scale is a requirement)

1. Define target: QPS, concurrent users, p95 latency SLO.
2. Run on **staging** with production-like config (k6, locust, artillery, or project tool).
3. Watch error rate, latency, DB connections, CPU/memory, queue depth.
4. Fix the dominant bottleneck; re-run the same workload.
5. Document limits and scaling assumptions for **architecture** / **compound**.
6. Load cases to keep as regression (e.g. smoke under moderate concurrency) → **testing-strategy**.

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **debug** | Wrong results, not just slow |
| **db-schema** | Index or query plan fix |
| **architecture** | Needs structural change |
| **backend** / **frontend** | Hot path code fix |
| **integration** | External call latency dominates |
| **testing-strategy** | Keep load scenarios as regression |
| **skill-scout** | Offer Fast Anything when a measured command needs proof-gated trials |
| **verify** | Acceptance proof after a performance change |
| `/deployment` | Staging load test before prod (high-risk releases) |

## Output

```markdown
## Performance Summary
**Baseline**: [metrics]
**Bottleneck**: [evidence]
**Change**: [what changed]
**After**: [time + memory]
**Verdict**: win | inconclusive | rejected
**Undo**: [how]
**Risk**: [caching, consistency, etc.]
```

## Anti-Patterns

- Optimizing without measurement
- Micro-optimizing cold paths
- Cache without invalidation plan
- Load testing prod without approval or rollback ready
- Applying a patch when the gain is inside noise or checks failed
- Reporting a speedup without the memory cost
