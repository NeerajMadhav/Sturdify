---
name: incident-response
description: >
  Load when something is broken in production or an urgent live issue needs immediate triage.
  Triggers on: "production is down", "something broke", "urgent", "live issue", "users are affected",
  "incident", "outage", "postmortem", "this just broke in prod".
  Do NOT use for: non-urgent bugs in development — use debug instead.
disable-model-invocation: true
---

# Incident Response

**Manual invoke only** (`/incident-response`). Triage production incidents: stabilize, communicate, mitigate, then learn. Follow [GLOBAL.md](../GLOBAL.md) (read it if not in context).

## Phase 0: Routing Gate

1. Announce: `Active skill: incident-response — stabilize production`.
2. This skill is **manual-only** (`/incident-response`). Local/dev bug with no production impact → stop and route to **debug**.

Incident = text after the skill name + conversation context.

## Core Principles

1. **Stabilize first:** stop the bleeding (rollback, feature flag, scale, kill switch). Never wait for root cause to mitigate.
2. **Time-box; parallelize:** one track mitigates, one diagnoses.
3. **Communicate status:** what is broken, who is affected; "ETA unknown" is OK.
4. **Minimal change under pressure:** smallest safe mitigation; full fix can wait.
5. **Capture the timeline** while memory is fresh.

## Workflow

### Phase 1: Severity (first 5 minutes)

| Level | Signal |
|---|---|
| **SEV1** | Full outage or data loss |
| **SEV2** | Major feature broken for many users |
| **SEV3** | Degraded or partial impact |
| **SEV4** | Minor; workaround exists |

State: impact, start time (if known), current hypothesis.

### Phase 2: Mitigate (pick what applies)

- [ ] Recent deploy? → consider rollback
- [ ] Feature flag off?
- [ ] Scale capacity / restart unhealthy instances
- [ ] Disable toxic job or queue consumer
- [ ] Block bad traffic (WAF, rate limit)

### Phase 3: Diagnose (parallel)

1. Dashboards, logs, traces, error-rate spike time.
2. Correlate with deploys, config changes, dependency outages.
3. Compare to last known good.
4. Once stable → **debug** discipline for the causal chain.

### Phase 4: Resolve & follow-up

When mitigated:

1. Confirm recovery metrics.
2. Document timeline and root cause (or best current theory).
3. Create follow-ups: permanent fix, monitoring, and a runbook entry in `project_context/ops.md` → **Runbook** (or the repo's runbook).

### Postmortem template (when requested)

```markdown
# Incident: [title] — YYYY-MM-DD

## Summary
## Impact (duration, users)
## Timeline (UTC)
## Root cause
## What went well
## What went wrong
## Action items (owner, due)
```

## Cross-Skill Routing

| Skill | When |
|---|---|
| **debug** | After mitigation; find root cause |
| **backend** / **frontend** | Permanent fix |
| **plan** | Large or multi-system fix |
| **testing-strategy** | Regression tests for incident class |
| **compound** | Lesson or postmortem insight |
| `/deployment` | Roll forward fix after review |
| **security-review** | Suspected breach or auth failure |

## Anti-Patterns

- Large refactor during an active incident
- Silent fixes without recording what changed
- Blame without systemic fixes
