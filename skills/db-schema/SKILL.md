---
name: db-schema
description: >
  Load when designing database schemas, writing migrations, or reviewing data models.
  Triggers on: "database design", "schema change", "migration", "add a column", "data model",
  "index this", "concurrent writes", "transactions", "foreign key", "normalize this".
  Do NOT use for: general backend logic that doesn't involve schema — use backend instead.
paths: "**/migrations/**, **/migrate/**, **/prisma/**, **/schema.{rb,sql}, **/db/schema.*"
---

# Database Schema

Tables, indexes, constraints, migrations, integrity under concurrency. Postgres + **supabase-postgres-best-practices** installed → apply it.

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`. Read [GLOBAL.md](../GLOBAL.md) if not in context.
2. Request fits another skill → stop, name it, hand off. Production outage → `/incident-response`. Release readiness → `/deployment`.
3. No persistence change (handler logic only) → **backend**.

Input: text after the skill name + context.

## Rules

1. Migrations reversible when possible. No destructive DDL without a backup path.
2. Invariants live in the DB: FKs, unique, check constraints.
3. Index only for real query patterns.
4. Concurrency explicit: transactions, isolation, unique conflicts, idempotent writes.
5. Use the project's ORM/migration tool and conventions.
6. More than one app instance → zero-downtime expand → migrate → contract: add new shape; deploy code handling both; backfill in batches; drop old shape in a later release.
7. Money: integer minor units or `DECIMAL`, never float. Timestamps: UTC with timezone. Fixed sets: enums or check constraints. IDs in URLs: UUID/ULID.
8. Tenant-owned rows: `tenant_id` NOT NULL, indexed, in per-tenant unique keys, enforced by row-level security or a scoped repository.
9. Per table in `project_context/data.md`: owner, PII yes/no, retention, delete behavior (hard, soft, anonymize), backup coverage.

## Workflow

### Phase 1: Understand usage

Read the schema (`schema.rb`, migrations, Prisma, SQL dumps). Note read/write patterns, cardinality, naming, ID types (UUID vs serial). This work stores data and `project_context/data.md` is missing → copy `../kickoff/templates/project_context/data.md`, then fit `maturity.yml` with **maturity-gate** Phase 1.

### Phase 2: Propose change

| Element | Decision | Rationale |
|---------|----------|-----------|
| Tables/columns | ... | ... |
| Indexes | ... | ... |
| FKs / constraints | ... | ... |
| Migration steps | ... | ... |

Risky change (NOT NULL, renames, backfills) → add backfill strategy, lock/downtime risk, rollback plan.

### Phase 3: Migration

1. Write it with the project tool (Rails, Prisma, Flyway, etc.).
2. Large backfill → separate step.
3. Verify on representative data when possible.

## Review Checklist

- [ ] Nullable vs required justified
- [ ] Cascade rules on delete/update correct
- [ ] No silent truncation (string lengths, enums)
- [ ] Timestamps/timezones consistent
- [ ] Soft-delete matches repo pattern if used
- [ ] All-or-nothing multi-row writes in one transaction
- [ ] Every list/lookup query has a supporting index (`EXPLAIN` on realistic data)
- [ ] Backward compatible with currently deployed code (expand/contract)
- [ ] `data.md` updated: new tables, PII flags, retention, delete behavior
- [ ] Instances × pool size ≤ DB connection limit

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **backend** | App code must match new schema |
| `/deployment` | Migration ships with release |
| **performance** | Index needs query evidence |
| **integration** | External sync affected |

## Anti-Patterns

- App-only validation for critical invariants
- JSON blob as default escape hatch
- Unbatched blocking migrations on huge tables
