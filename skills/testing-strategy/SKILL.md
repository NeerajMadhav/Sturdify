---
name: testing-strategy
description: >
  Decide what to test and write the tests: unit, integration, end-to-end. Triggers on: "write tests", "what should we test", "coverage gaps", "test scenarios", "e2e test", "how do I test this". Do NOT use for: a test failing because of a code bug (debug).
---

# Testing Strategy

Decide **what** to test and **how**: pyramid, boundaries, high-value cases. Write tests when asked. Follow [GLOBAL.md](../GLOBAL.md) (read it if not in context).

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`.
2. Another skill fits → stop, name it, hand off. Test fails because production code is wrong → **debug** first.
3. Production outage → user runs `/incident-response`. Release readiness → `/deployment`.

Target = text after the skill name + conversation context.

## Core Principles

1. **Behavior, not implementation.** Assert outcomes users/API consumers care about.
2. **A test must be able to disagree with the code.** Expected values come from the spec, a worked example, or a known-good result, never from repeating the code's own calculation or pasting its current output.
3. **Fakes behave like the real thing.** Fake only what is outside the system (payments, email, other services), and copy its answers and errors from its docs, types, or a recorded response.
4. **Highest risk first:** auth, money, data loss, core flows before edge polish.
5. **Layered coverage:** every production feature gets unit tests for logic, integration tests for API/DB boundaries, at least one E2E or smoke test on the critical path.
6. **Validation matrix:** valid, invalid, boundary, auth, concurrency — not just happy path.
7. **Fast feedback:** deterministic, isolated; no flaky timing.
8. **Match existing test patterns.**
9. **Deploy parity:** critical integration/E2E tests run in CI against the artifact or config that ships (Docker image, staging env).

## Workflow

### Phase 1: Map the surface

1. Entry points (API, UI actions, jobs).
2. Critical paths and failure modes.
3. Acceptance criteria from `requirements.md` or the spec (`docs/features/...`) if present; each maps to at least one test.
4. Existing coverage (grep test files; coverage report if available).
5. CI entry point. Deploy has no test gate → flag it.

### Phase 2: Validation matrix

Build this table before writing tests (minimum columns):

| Scenario | Input / preconditions | Expected outcome | Type | Priority |
|---|---|---|---|---|
| Happy path | Valid request | Success response / state change | unit + integration | P0 |
| Invalid input | Missing or malformed field | 400/422 with clear error | unit + integration | P0 |
| Boundary | Min/max length, empty list, zero | Correct handling | unit | P1 |
| Unauthorized | No token / wrong user | 401/403; no data leak | integration | P0 |
| Duplicate / retry | Same idempotency key or double submit | No double side effect | integration | P1 |
| Concurrent users | Two actors same resource | No lost update / race | integration | P1–P2 |

Add domain rows (payments, file upload, webhooks…).

**Layer rule:** P0 scenarios need unit coverage for pure logic and integration coverage for HTTP/DB boundaries. At least one P0 critical path needs E2E or smoke.

**Contract row:** API crosses services → add a scenario validating request/response against OpenAPI or the agreed schema; hand off to **integration**.

### Phase 3: Strategy summary

Ordered implementation:

| Area | Type | Scenarios covered | Priority |
|---|---|---|---|
| ... | unit / integration / e2e / smoke | ... | P0–P2 |

Include **Must-have** (P0: happy path, main validation errors, auth), **Should-have** (P1: boundaries, retries, key edge cases), **Load / scale** (only when required → **performance** load-test plan), **Explicitly skip** (with reason).

### Phase 4: Implement (when requested)

1. Use existing test helpers and fixtures.
2. One logical behavior per test; descriptive names.
3. Run the tests you added or changed, not the full suite ([Tests](../GLOBAL.md#tests)). Fix test code only. App code fails → switch to **debug**.

## Output

- Strategy only → **validation matrix** + layer summary + recommended order.
- Writing tests → files added/changed, how to run them, P0 scenarios now covered.
- Before ship, confirm: P0 matrix rows have passing tests; critical path has smoke/E2E; **`verify`** P0 proofs pass; user runs **`/deployment`**.

## Cross-Skill Routing

| Skill | When |
|---|---|
| **debug** | Tests fail due to production bug |
| **refactor** | Hard-to-test code needs restructuring |
| **code-review** | Tests added; review before merge |
| **feature-design** | Acceptance criteria need mapping to tests |
| **performance** | Load, concurrency, or scale tests |
| **security-review** | AuthZ / abuse scenarios |
| **integration** | Contract tests at service boundaries |
| **verify** | Run AC proof commands before ship |
| `/deployment` | Pre-ship gate — tests pass in CI on deploy artifact |

## Anti-Patterns

- 100% coverage as a goal; testing private methods directly; E2E for every branch
- Mocking the system under test into meaninglessness; a test that would still pass if the feature were broken
- Only happy-path tests for production endpoints
- Tests that pass locally but never run in CI before deploy
