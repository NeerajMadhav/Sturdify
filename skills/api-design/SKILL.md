---
name: api-design
description: >
  Load when designing, reviewing, or improving API endpoints, request/response contracts, or interfaces.
  Triggers on: "design this API", "review this endpoint", "API contract", "request response shape",
  "REST design", "versioning", "breaking change", "response format".
  Do NOT use for: implementing an already-designed API — use backend instead.
---

# API Design

Design or review **contracts**: resources, methods, request/response shapes, errors, versioning. No server implementation.

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`. Rules: [GLOBAL.md](../GLOBAL.md).
2. Request fits another skill → stop, name it, hand off.
3. Production outage → user runs `/incident-response`. Release readiness → `/deployment`.
4. Implementing handlers or business logic → **backend**.

## Core Principles

1. **Resource-oriented:** nouns for resources; HTTP verbs for actions (REST) or consistent RPC naming.
2. **One error shape for the whole API** (RFC 9457 problem details or the repo's existing envelope): stable `code`, human message, field-level `errors[]` for validation. No stack leaks.
3. **Contract is the validation source:** each field states type, required, length/range, format, enum values. Backend enforces; frontend mirrors. Generate types/clients when the stack supports it (OpenAPI, tRPC, GraphQL codegen).
4. **Backward compatible:** version or extend. Breaking changes are explicit and migrated.
5. **Lists:** limits, cursors, sort/filter conventions.
6. **Consistent** dates, IDs, enums, and null vs omit across the API.

**Input:** text after the skill name plus conversation context.

## Workflow

### Phase 1: Model the domain

Resources and relationships; callers (frontend, partners, mobile); auth per operation. Read `project_context/backend.md` → **API conventions** and follow them; none yet → decide them here (error shape, pagination, versioning) and write them there.

### Phase 2: Design endpoints

Per operation:

```markdown
### [METHOD] /path

**Purpose**: ...
**Auth**: ...
**Request**: (body, query, headers)
**Response 200**: (shape + example)
**Errors**: 400, 401, 403, 404, 409, 422, 500 — when each applies
```

### Phase 3: Review checklist

- [ ] Idempotency for unsafe retries (POST vs PUT, idempotency keys)
- [ ] Naming consistent with existing API
- [ ] No over-fetching; optional `include`/`fields` if needed
- [ ] Every list has a default and max page size (cursor pagination for large or changing sets)
- [ ] Request size limits stated; response fields are an explicit allowlist (no internal or cross-tenant fields)
- [ ] One screen needs one or two calls, not many
- [ ] No boolean flags piling up on one resource
- [ ] Breaking change plan if replacing an existing contract
- [ ] **Contract artifact** — OpenAPI/GraphQL/schema snippet checked into repo or linked in plan when consumers exist

Then hand off per the table below.

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **backend** | Contract agreed; implement handlers |
| **db-schema** | New tables/columns required |
| **integration** | External consumer or third-party API involved; contract tests |
| **testing-strategy** | Contract test scenarios from endpoint design |
| **verify** | curl/OpenAPI proofs for P0 endpoints |
| **security-review** | Public or auth-sensitive endpoints |

## Anti-Patterns

- Chatty APIs (many round trips for one screen)
- Different error shapes per endpoint
