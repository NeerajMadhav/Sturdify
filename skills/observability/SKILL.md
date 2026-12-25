---
name: observability
description: >
  Logs, metrics, traces, alerts, and correlation IDs. Triggers on: "add logging", "add metrics", "tracing", "monitoring", "OpenTelemetry", "alert on", "structured logs". Do NOT use for: slowness itself (performance) or a live outage (/incident-response).
---

# Observability

Instrument as you build so production is debuggable. Scope: services, jobs, integrations with a prod path; skip throwaway local code.

## Phase 0: Routing Gate

Announce `Active skill: <name> — <one-line goal>`. Different skill fits → stop, name it, hand off. Outage → user runs `/incident-response`; release readiness → `/deployment`. Read [GLOBAL.md](../GLOBAL.md) if not in context.

- Finding why it's slow → **performance** (may return here after baseline).

## Rules

1. Use the project's logger, metrics, tracing libs; none new without cause. Log at boundaries with the request ID per [GLOBAL.md — Code](../GLOBAL.md#code), in the format sibling services use.
2. Structured logs (key-value or JSON) with correlation/request ID when the repo has one.
3. Alert on user-visible failure (error rate, latency SLO), not every log line; alert when budget burns (e.g. error rate > X% for 5m).
4. No secrets or PII in logs: redact tokens, passwords, full card numbers.
5. No unbounded metric label values.

## Checklist

### Logging
- [ ] Errors log with context (operation, IDs safe to log, stack server-side only)
- [ ] Request/correlation ID propagated across async boundaries when applicable
- [ ] Log level appropriate (debug not default in prod hot paths)

### Metrics (when repo supports)
- [ ] Rate, errors, duration (RED) on critical endpoints or jobs
- [ ] Business-critical counters only where already patterned
- [ ] SLO: p95 latency and error-rate targets documented for new prod paths

### SLO / alerts (production paths)
- [ ] Alert fires on user-visible degradation (5xx rate, timeout spike), not log volume alone
- [ ] Dashboard or query to check SLO during **`/deployment`** post-deploy watch; `/deployment` checklist lists dashboards/alerts for new paths
- [ ] Novel failure mode → runbook link in alert or **compound** doc for on-call

### Tracing (when repo supports)
- [ ] Spans on outbound calls and DB when library present
- [ ] Trace context passed to background jobs
- [ ] One ID end to end: the caller sends a request/trace ID (`traceparent` or `X-Request-Id`); a frontend does this when the product has screens. The API logs it, passes it to jobs, queues, external and AI calls, and returns it in error responses so support can find the trace
- [ ] AI calls traced with prompt version, model, tokens, cost, and guardrail outcome (**ai-features**), only when the product calls a model

### Frontend (client side, only when the product has screens)
- [ ] Client errors and unhandled rejections captured with release version and the request/trace ID (the repo's error tracker, e.g. Sentry)
- [ ] Core Web Vitals or page timing for key pages when the stack supports it
- [ ] No PII, tokens, or form contents in client telemetry

### Product events (only when `product.md` names a success metric)
- [ ] One event per step toward that metric, named in one place, so the metric can be read from data and not guessed
- [ ] No PII in events; ask for consent where the law requires it

### Audit trail
- [ ] Admin, permission, and data-changing actions write an audit entry (actor, action, target, time; tenant only when the product has tenants) separate from debug logs, retained per `data.md` when the product stores data

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **backend** | Handlers/jobs |
| **integration** | Third-party calls |
| **performance** | Before/after baseline |
| `/deployment` | Pre-ship monitoring gate (user runs it) |
| `/incident-response` | Active production issue (user runs it) |
| **frontend** | Client errors, trace ID propagation |
| **ai-features** | Model traces, cost, guardrails |

## Anti-Patterns

- Logging every variable at info in loops
- New observability platform for one endpoint
- Alerts with no runbook or owner
