---
name: backend
description: >
  Load when building, reviewing, or improving server-side code, APIs, services, or data processing.
  Triggers on: "backend logic", "server error", "API endpoint", "service layer", "data processing",
  "business logic", "handler", "middleware", "background job", "queue", "server-side".
  Do NOT use for: frontend or UI code — use frontend instead.
paths: "**/api/**, **/server/**, **/services/**, **/handlers/**, **/middleware/**, **/controllers/**, **/routes/**"
---

# Backend

Server-side logic: handlers, services, jobs, middleware, business rules. Follow [GLOBAL.md](../GLOBAL.md) (read it if not in context); headers, docstrings, naming, and logging follow its [Code](../GLOBAL.md#code) rules.

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`.
2. Another skill fits → stop, name it, hand off. UI → **frontend**; contract design only → **api-design**; schema only → **db-schema**.
3. Production outage → user runs `/incident-response`. Release readiness → `/deployment`.

Target = text after the skill name + conversation context.

## Core Principles

1. **Thin handlers, fat domain.** HTTP layer parses/validates; business rules live in services. Match the repo's layers (controllers → services → repositories).
2. **Validate at boundaries.** One schema per request (repo's library: Zod, Pydantic, Joi, class-validator…): type, required, length, range, format; reject unknown fields. Server is authoritative. Same language as client → export the schema for client reuse; otherwise the **api-design** contract is the shared source.
3. **Explicit errors.** Typed errors, correct HTTP status, context logged server-side, internals never leaked to clients.
4. **Multi-user safe.** AuthZ on every path; no user reads or mutates another's data.
5. **Stateless.** Any instance serves any request: no in-memory sessions, local uploads, or shared local caches (use DB, object storage, Redis).

## Workflow

### Phase 1: Locate patterns

1. Find similar endpoints/services; note their auth, validation, error handling, and tests to extend.
2. Read `project_context/architecture.md` (tenancy, auth model), `backend.md` (API conventions, jobs, caching, rate limits), `data.md`, `preferences.md`. This work adds a server or API and `backend.md` is missing → copy `../kickoff/templates/project_context/backend.md`, then fit `maturity.yml` with **maturity-gate** Phase 1. New job, cache, or rate limit → add its row to `backend.md`.
3. Apply installed skills: **api-and-interface-design** (new/changed contracts), **security-and-hardening** (auth, input, secrets), **supabase-postgres-best-practices** (any Postgres schema, query, RLS).

### Phase 2: Implement or review

1. Input validation and authZ.
2. Business logic; transactions where needed.
3. Persistence via the existing data access layer.
4. Response mapping per the **api-design** contract, if any.
5. Observability on new/changed production paths: structured logs with request/correlation ID and sibling prefix tags; stage boundaries and external call failures, not every loop iteration; metrics/timing on the critical path if the repo uses them; health/readiness unaffected. Throwaway or local-only code → skip heavy instrumentation.

### Phase 3: Verify

1. Unit tests for logic; integration tests for the HTTP boundary when valuable.
2. Validation scenarios from the **testing-strategy** matrix (invalid input, auth, duplicate submit).
3. Run linter/typecheck.
4. Production errors → **debug**. Slowness → **performance**.

## Production reliability checklist

- [ ] Timeouts on all outbound HTTP/DB calls; circuit breakers on outbound dependencies
- [ ] Retries only where idempotent; exponential backoff documented; jobs and webhooks retry-safe
- [ ] Connection pooling for DB and HTTP clients
- [ ] Heavy work off the request thread (queue, background job)
- [ ] Rate limiting/abuse protection on public or expensive endpoints when applicable
- [ ] No hardcoded localhost, dev credentials, or `if DEBUG` behavior changing prod semantics
- [ ] Concurrent writes use transactions, optimistic locking, unique or DB constraints — never accidental last-write-wins

## Request and response checklist

- [ ] Every input (body, query, params, headers, files) parsed by a schema; failure → 422 with field-level errors in the project's one error shape
- [ ] Mass assignment blocked: only allowlisted fields reach the model (never spread the request body into an update)
- [ ] Responses mapped through an explicit output type/DTO — never raw ORM rows (leaks `password_hash`, internal flags, other tenants' IDs)
- [ ] Lists paginated with a server-enforced max page size; only needed columns; no N+1
- [ ] Body size limits; uploads checked for type and size
- [ ] Create/charge endpoints take an idempotency key or are retry-safe
- [ ] Compression and cache headers (ETag / `Cache-Control`) on read-heavy public responses when supported

## Runtime readiness (one server now, load balancer / autoscaling / Kubernetes later)

- [ ] Config from env vars, validated at startup; missing/invalid → fail fast
- [ ] `/health` (process alive) and `/ready` (DB and dependencies reachable)
- [ ] Graceful SIGTERM: stop accepting, finish in-flight requests, close pools
- [ ] Structured logs to stdout; no local log files
- [ ] Migrations as a separate release step, not on instance boot
- [ ] Long or scheduled work in a queue/worker process, not the web process
- [ ] Dockerfile when the deploy target uses containers

## Review Checklist

- [ ] Auth on every mutating path; object-level authZ (own records only)
- [ ] Secrets from env, never hardcoded
- [ ] Request/response and runtime readiness checklists pass

## Cross-Skill Routing

| Skill | When |
|---|---|
| **plan** | Work follows a plan |
| **api-design** | Contract undefined or inconsistent |
| **db-schema** | Persistence model or migration |
| **debug** | Errors, failing behavior |
| **performance** | Latency or resources |
| **integration** | Third-party or internal service boundary |
| **security-review** | Auth, input, data exposure |
| **observability** | New prod paths need logs/metrics/traces |
| **ai-features** | Endpoint calls a model or runs an agent tool |
| **documentation** | Public API or setup docs changed |

## Anti-Patterns

- Business logic in controllers/templates
- Swallowed exceptions; internal errors leaked to clients
- Utility files for a few lines; README or scripts nobody requested
