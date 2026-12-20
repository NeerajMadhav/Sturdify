---
name: architecture
description: >
  Load when the user is making technology decisions, designing systems, or evaluating architectural approaches.
  Triggers on: "how should we structure this", "design this system", "should we use X or Y",
  "architecture decision", "tech decision", "how do these pieces fit", "system design",
  "council this", "pressure-test this decision".
  Do NOT use for: single-file code decisions — use code-review or refactor instead.
---

# Architecture

Make **system-level** decisions (boundaries, components, data flow, technology trade-offs). Output a decision, not code.

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`. Rules: [GLOBAL.md](../GLOBAL.md).
2. Request fits another skill → stop, name it, hand off.
3. Production outage → user runs `/incident-response`. Release readiness → `/deployment`.
4. Single-file cleanup → **refactor**. API-only contract → **api-design**. New feature behavior → **feature-design** first. Use this skill only when multiple components, services, or long-lived choices are in play. A diagram of the system → **skill-scout** if Archify is not installed; a diagram does not replace the decision record.

## Core Principles

1. **Constraints before options:** scale, team, latency, compliance, existing stack.
2. **Simplest system that works:** no distributed complexity without measured need.
3. **Explicit boundaries:** data ownership, sync vs async, failure modes.
4. **Reversibility:** prefer decisions that can evolve; document one-way doors.
5. **Extend existing repo patterns** unless there is a strong reason not to.
6. **Design for scale-out, deploy for today:** build the baseline from day one; climb a rung only when its trigger is measured.

## Production shape

**Baseline:** include only the parts this product has. A deployed service: stateless process, config in env vars, health and readiness, graceful shutdown, structured logs to stdout; a worker or queue only when it has background work; a container image when the host uses containers. Screens, an API, and a database are separate deployable parts only when those parts exist. A CLI, library, or static site keeps the parts it actually ships.

| Rung | Setup | Move up when (measured) |
|------|-------|-------------------------|
| 1 | One app instance, plus a managed DB when the product stores data (PaaS: Render, Railway, Fly, Vercel + Supabase/Neon, App Service) | Default while scale is about 20–50 users, including an `assumed` fallback |
| 2 | 2+ instances behind the platform load balancer; Redis for cache/rate limits/queues | Need zero-downtime deploys, or one instance's CPU/memory is regularly > 70% |
| 3 | Autoscaling on CPU/latency/queue depth; read replica or connection pooler (PgBouncer) | Traffic varies a lot by time, or DB connections/reads are the bottleneck |
| 4 | Kubernetes (managed: EKS/AKS/GKE) with HPA, ingress, secrets manager | Several services with different scaling needs and a team to operate a cluster |

**Size it before picking a rung:** peak QPS ≈ DAU × requests per user per day ÷ 86,400 × 2–3; storage ≈ writes per day × record size × retention days; bandwidth ≈ peak QPS × response size. Write the numbers and assumptions next to the rung; they become the triggers to re-check. The rung table is for a deployed service. Re-read `product.md` scale and any measured load result on each run; if either changed, update the rung and the next trigger.

**Code structure:**

- Organize by domain module (`billing/`, `projects/`), not technical type. A module exposes a small public interface; it owns its tables only when the product stores data. Others call the interface only.
- Dependencies point inward only across the parts that exist: UI → API client → contract when there are screens and an API; handler → service → repository when there is a server and stored data. Domain logic imports no web framework or ORM types.
- One contract shared by client and server (OpenAPI-generated types, tRPC, or a shared schema package) only when both a client and a server exist.
- External providers (payments, email, storage, LLMs) behind an adapter interface.
- Explicit extension points: config and feature flags (also kill switches), not code forks. New behavior = new module or strategy.
- Enforce boundaries with the stack's tool (dependency-cruiser or eslint-plugin-boundaries for JS/TS, import-linter for Python), run by **quality-gate**.
- Folder tree written in `project_context/architecture.md` → Components before building; new files go where it says. Existing repo → follow its current tree; never start a parallel one.
- Microservices only for separate teams or very different scaling/release needs. A product with a server and no such reason → modular monolith.
- Record the current rung and the next trigger in `project_context/architecture.md`. No deployed service → Scale rung is `n/a — no deployed service`.

**Input:** text after the skill name plus conversation context.

## Workflow

### Phase 1: Context

1. Map components, data stores, entry points.
2. List constraints and non-goals. No deployed service → leave Scale rung as `n/a — no deployed service`. Otherwise re-read `product.md` scale and any measured load result; if either changed since the recorded rung, update Scale rung.
3. Name one primary decision for the session.
4. If the product calls a model and needs an agent runtime or a user-facing agent UI, include that choice in the options and ask. Do not add TrueForge, AG-UI, or any harness unless the user says yes.

### Phase 2: Options

Present 2–3 options, each with: description, pros/cons, operational cost (deploy, monitor, debug), fit with the codebase. Recommend one with reasoning.

**Council (optional):** only for a one-way door (data model, tenancy, auth, vendor lock-in, anything costly to undo) or when the user asks.

1. Frame the decision once: context, constraints, options, stakes. No recommendation in it.
2. Run 3 fresh-context subagents in parallel, each with only the framing and one lens: **Contrarian** (how each option fails), **First principles** (is this the right question), **Executor** (smallest path to ship and operate it). 150–300 words, no hedging.
3. One review subagent sees the answers anonymized and shuffled (A/B/C): strongest and why, biggest blind spot, what all missed.
4. Synthesize: where they agree, where they clash (keep both sides), blind spots the review caught, one recommendation (may side with the minority), the first step. Differs from your recommendation → show both and let the user decide. Feed it into the ADR's Consequences and Alternatives considered.

Small or fast main model → run the lenses one at a time ([GLOBAL](../GLOBAL.md#subagents-and-models)). No subagents available → say so, run the lenses inline, and label the result single-agent.

### Phase 3: Decision Record

Write or summarize as an ADR:

```markdown
# [Decision title]

## Status
Proposed | Accepted

## Context
[Forces and constraints]

## Decision
[What we will do]

## Consequences
[Positive, negative, follow-ups]

## Alternatives considered
[Brief]
```

Durable decision → save to `docs/architecture/YYYY-MM-DD-<slug>.md`.

### Phase 4: Record in project context (kit projects)

If `project_context/architecture.md` exists:
1. Update touched sections (Shape, Components, Extension points, Scale rung, Data & control flow, Tenancy model, Auth model, AI features, Integrations); replace any `Draft — confirm in architecture` marker.
2. Add to **Decisions**: `YYYY-MM-DD — decision — link to ADR`.
3. This skill's part of the stage 3 exit: Components (with module boundaries) filled. Tenancy model, Auth model, and AI features are filled, or `n/a — <reason>` when that part does not exist. The full exit also needs `security.md` and, if the product stores data, `data.md` ([Stage Machine](../GLOBAL.md#project-stage-machine)).

## Cross-Skill Routing

- Codebase needs mapping first → **explore**
- API shape → **api-design**
- Schema implications → **db-schema**
- Security implications → **security-review**
- Implementation tasks → **plan**
- Ready to build → **backend** / **frontend** (**plan** first if multi-step)

## Anti-Patterns

- Big-design-up-front for a small feature
- Choosing tech for resume value
- No named failure modes
- Kubernetes, microservices, or multi-region for an MVP with no measured need
- Server-local state (sessions, uploads, cron) that breaks with a second instance
