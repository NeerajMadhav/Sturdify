---
name: integration
description: >
  Connect systems: frontend to backend, service to service, third-party APIs, webhooks, data sync. Triggers on: "integrate this", "connect these", "webhook", "third-party service", "contract mismatch", "services not talking". Do NOT use for: one standalone API's design (api-design).
---

# Integration

Connect systems: frontend ↔ backend, third-party sync, webhooks, cross-boundary contract mismatches.

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`. Read [GLOBAL.md](../GLOBAL.md) if not in context.
2. Request fits another skill → stop, name it, hand off. Production outage → `/incident-response`. Release readiness → `/deployment`.
3. Use when 2+ systems exchange data or events. One standalone API → **api-design**. UI-only → **frontend**. Server-only → **backend**.

Input: text after the skill name + context.

## Rules

1. Contract first: shapes, auth, errors, idempotency agreed across the boundary.
2. Fail visibly: timeouts, retries with backoff, dead-letter or alert on poison messages.
3. Pin and monitor third-party API versions.
4. Test the boundary: contract tests or recorded fixtures.
5. Trace one request across all hops.

## Workflow

### Phase 1: Map the boundary

```text
[Client] → [Your API] → [Third party / DB / Queue]
```

Document protocol (HTTP, gRPC, queue, webhook), auth (API key, OAuth, mTLS), shapes both sides expect, sync vs async, retry semantics.

### Phase 2: Gap analysis

| Check | Client expects | Server provides | Match? |
|-------|----------------|-----------------|--------|
| ... | ... | ... | ✓ / ✗ |

Common failures: field name/type mismatch, timezone/date serialization, pagination shape, auth header scope, CORS or network path blocked.

### Phase 3: Implement & verify

1. Align the contract (redesign → **api-design**).
2. Adapter layer at the boundary; never leak vendor types inward.
3. **Contract tests**: request/response match the agreed shape (OpenAPI diff, schema assert, or recorded fixtures).
4. Integration test or manual trace with real/staging credentials.
5. Monitor success rate, latency, error codes.

### Contract test checklist

- [ ] Consumer expectations documented (types, status codes, error shape)
- [ ] Provider tested against the contract, not only mocks
- [ ] Breaking-change detection if an OpenAPI/GraphQL schema is in the repo
- [ ] Matrix rows → **testing-strategy**; proofs → **verify**

### Webhooks and outbound messages (when used)

- [ ] Incoming webhook: signature checked on the raw body, old timestamps refused, duplicates dropped by event ID, answered fast with the work done in a job
- [ ] Email or SMS goes through one adapter from a job, with an idempotency key; staging can never reach real recipients
- [ ] Sending domain has SPF, DKIM, and DMARC; bounces, complaints, and unsubscribes stop further sends

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **api-design** | Wrong API shape |
| **testing-strategy** | Contract + E2E matrix |
| **verify** | Proofs across boundary |
| **plan** | Multi-step wiring |
| **frontend** | UI wrong, API correct |
| **debug** / **backend** | Server bug |

## Anti-Patterns

- Third-party SDK types leaking through the app
- Infinite retry on 400 errors
- Integration without timeout
