---
name: security-review
description: >
  Vulnerabilities, authentication, authorization, tenant isolation, secrets, data exposure. Triggers on: "security review", "is this secure", "check permissions", "auth review", any change to login, uploads, payments, or user data. Do NOT use for: general review (code-review).
---

# Security Review

Adversarial review: vulnerabilities, authN/authZ, secrets, data exposure.

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`. Read [GLOBAL.md](../GLOBAL.md) if not in context.
2. Request fits another skill → stop, name it, hand off. Production outage → `/incident-response`. Release readiness → `/deployment`.
3. Use for auth, permissions, user data, secrets, uploads, public endpoints, or an explicit ask. No security surface → **code-review**.

Input: text after the skill name + context.

## Rules

1. Map every input and caller. Assume hostile input.
2. Least privilege for roles, scopes, data access.
3. Secrets in env/vault with rotation. Never in code. Never log tokens/PII.
4. Validate at entry; also enforce at the data layer where possible.
5. Credential leak or exploitable issue → report immediately.

## Review Checklist

Apply a section only when that surface exists. Cookie and CSRF checks need cookie sessions. CORS and browser headers need a browser client. Public-key and frontend-bundle probes need a public client. No user accounts → the authentication section and the logged-out and other-user probes are `n/a`. A missing surface → skip that item and say why. Role columns that differ from `product.md` → rewrite the columns from the `product.md` roles, then review against those roles.

### Authentication & Session
- [ ] Stack's established auth library/provider; no hand-rolled password or token crypto
- [ ] Protected routes validate session/token; short-lived access tokens; revocable sessions; logout invalidates server-side
- [ ] Cookies `HttpOnly`, `Secure`, `SameSite`; CSRF protection on cookie-authenticated mutations
- [ ] Passwords hashed with argon2id or bcrypt; reset tokens single-use and expiring; no account enumeration in login/reset responses

### Authorization
- [ ] **Access matrix** in `project_context/security.md`: roles × actions × scope (own / tenant / all); every endpoint maps to a row
- [ ] Deny by default: no explicit policy → rejected; enforced in middleware or a shared policy function, not per handler
- [ ] Object-level check on every read/write by ID (no IDOR/BOLA): load by `id AND owner/tenant`, never `id` alone
- [ ] Role and ownership from the server session, never request fields; users cannot change their own role or tenant
- [ ] Tests for each deny row (wrong role, wrong owner, wrong tenant, anonymous), not only the happy path
- [ ] Admin and destructive actions write an audit log entry (who, what, when, target)

### Multi-tenancy (more than one customer or org shares the system)
- [ ] Tenant ID from the authenticated session/token, never URL, body, or client-controlled headers
- [ ] Tenant scoping at the data layer (row-level security, scoped repository, or required filter), not only handlers
- [ ] Jobs, retries, exports, webhooks, notifications carry and check tenant context; missing context fails closed
- [ ] Cache keys, search indexes, storage paths, queues include tenant scope
- [ ] Negative test: tenant A cannot read, change, or export tenant B's data, and the response does not reveal the record exists

### Abuse & Availability
- [ ] Rate limits on login, signup, password reset, expensive endpoints
- [ ] Request size and pagination limits on list and upload endpoints

### Input & Output
- [ ] Injection (SQL, command, XSS, template); path traversal on file operations; SSRF on outbound requests
- [ ] Output encoding for user-generated content
- [ ] When the product streams agent output or runs agent tools: streamed text, tool arguments, tool results, and shared UI state validated before the app acts or renders them
- [ ] Server-side validation for every field the client validates
- [ ] Uploads: type checked by content, size-limited, outside the web root, non-guessable names
- [ ] Incoming webhooks verify the provider signature and reject replays

### Data & Secrets
- [ ] PII minimized; encrypted at rest/transit where required
- [ ] No secrets in repo, logs, or client bundles
- [ ] Safe error messages (no stack traces to users)

### Agents (the product runs an AI agent with tools, memory, or other agents)
OWASP Top 10 for Agentic Applications (2026). Skip a line whose part does not exist, and say so.
- [ ] ASI01 goal hijack: retrieved text, files, and web pages cannot change the agent's instructions or approve an action
- [ ] ASI02 tool misuse and ASI03 identity: fewest tools; arguments validated; every call authorized as the end user with short-lived, narrow credentials
- [ ] ASI04 supply chain: models, MCP servers, skills, and plugins pinned to a reviewed version
- [ ] ASI05 code execution: generated code runs in a sandbox with no secrets and no open network
- [ ] ASI06 memory poisoning: what may be stored is validated, scoped per user or tenant, and can be inspected and erased
- [ ] ASI07 agent-to-agent messages authenticated; ASI08 failures contained: step, time, and spend limits stop a runaway loop
- [ ] ASI09 trust: the approval screen shows the exact action and target, not the agent's summary of it
- [ ] ASI10 rogue agent: actions logged per agent, an owner named, and a tested off switch

### Dependencies & Config
- [ ] Known dependency CVEs (when tooling available)
- [ ] CORS allowlist (no `*` with credentials); headers CSP, HSTS, `X-Content-Type-Options`, frame protection; TLS everywhere
- [ ] DB and service accounts least-privilege; app user is not superuser/owner

### Live probes (running app, local or staging, test accounts only)
Reading code misses what the deployed config does. Send real requests and record each status code as evidence:
- [ ] Logged out: every private page and API returns 401/403 or redirects to login, with no data in the body
- [ ] Logged in as user A: requesting user B's or tenant B's record by ID returns 403/404, never the record
- [ ] Public client key only (e.g. Supabase anon key from the frontend): a one-row read on each table is refused or returns no rows
- [ ] Built frontend bundle contains no secret keys (service-role, private API, signing)
- No running app → mark these `unverified` in the verdict; never `Pass`.

**Fixing findings:** follow the list rule ([rule 5](../GLOBAL.md#core-rules)): critical and high first, in batches, each with its own test. New findings go on the list, not into the current batch, unless critical.

**Fresh-context second opinion** (auth, tenant data, payments, secrets, or the user asks): a `security-auditor` given only the repo path, base branch, and diff — not this conversation. No subagents → re-review the diff alone from the top. Merge its findings into the table below; do not fix unless asked.

## Output Format

| Severity | Finding | Location | Exploit scenario | Remediation |
|----------|---------|----------|------------------|-------------|

Severity: **critical** (exploitable now: auth bypass, cross-tenant access, leaked secret, injection) · **high** (exploitable with effort) · **medium** (defense-in-depth gap) · **low** (hardening).

Verdict: **Pass** (no findings) | **Pass with hardening** (medium/low only, added to `tracker.md`) | **Fix before ship** (any critical or high)

Kit projects → in `project_context/security.md`: add missing **Access matrix** rows (one per endpoint/action, with deny tests); fill **Authentication** and **Secrets** if empty; append to **Review log**: `YYYY-MM-DD — scope — verdict — open findings`.

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **code-review** | Broader quality pass after fixes |
| **debug** | Exploit reproduced as active bug |
| **dependency-upgrade** | Fix is a version bump |
| `/deployment` | Release blocked on security items |

## Anti-Patterns

- Security theater (headers only, no authZ check)
- Client-side-only authorization
- Authorization judged by reading code only, without the live probes
- "Internal only" dismissals without network proof
