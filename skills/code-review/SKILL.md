---
name: code-review
description: >
  Review a diff, pull request, or existing code for bugs and risk. Triggers on: "review this", "check this code", "look at this PR", "any issues here", "before I merge", "address this review feedback". Do NOT use for: something that is broken (debug) or security only (security-review).
---

# Code Review

Pre-merge feedback on a diff, PR, or files: correctness, security, maintainability, fit with project patterns.

## Phase 0: Routing Gate

Announce `Active skill: <name> — <one-line goal>`. Different skill fits → stop, name it, hand off. Outage → user runs `/incident-response`; release readiness → `/deployment`. Read [GLOBAL.md](../GLOBAL.md) if not in context.

- Runtime failure or something actively broken → **debug** first.

## Rules

1. Read the actual diff and surrounding code, not just the description. No false positives.
2. State the change's intent before judging it.
3. Each finding = concrete issue + suggested fix. No vague "consider improving."
4. Style nits never block; data loss and auth bugs do.

Default scope: current branch vs default base, or files the user named.

## Workflow

### Phase 1: Scope

Get the diff (`git diff`, PR via `gh`, or open files). Summarize intent in 2–3 lines. List every file in the review scope. Each file ends this review as reviewed, or skipped with a reason. A file left out means the review is incomplete.

### Phase 2: Review

- [ ] Logic correct; edge cases handled
- [ ] Security (injection, auth, secrets, user input)
- [ ] Error handling explicit; no silent failures
- [ ] Matches project conventions
- [ ] Tests adequate — P0 validation scenarios covered per **testing-strategy** matrix
- [ ] Production paths: timeouts, authZ per user, no dev-only config leaking to prod
- [ ] No unnecessary scope creep
- [ ] **Maintainability:** short file header paragraph on new/changed source files; needed why-comments and public/non-obvious docstrings present; names accurate and domain-clear
- [ ] **Logging:** error paths log with context; matches repo logger/prefix pattern; no secrets in logs
- [ ] **No file sprawl:** no unsolicited README, scripts, or helper modules — extend existing files unless plan/user requires new ones

**Spec traceability** (when acceptance criteria exist in `requirements.md`, a spec, or a plan):

| AC / requirement | Implementation (file/area) | Test / proof | Status |
|----------------|---------------------------|--------------|--------|
| AC-1 | ... | ... | met / gap |

- Traceability gap → verdict cannot be **Ready to merge** until **verify** passes or gaps are fixed.
- Touches auth, migrations, or public APIs → add **security-review** / **db-schema** lenses.
- Large or high-risk → run `reviewer`, `security-auditor`, `data-reviewer` subagents in parallel with the plan path.
- **Fresh-context second opinion** (high-risk, or the user asks for one): a `reviewer` given only the repo path, base branch, and diff — not this conversation — so it cannot inherit the author's assumptions. No subagents → re-review the diff alone from the top, ignoring earlier reasoning. Report `Severity | Location (file:line) | Finding`, highest first, or "No bugs found". Do not fix unless asked.

### Phase 3: Report

| Level | Meaning |
|-------|---------|
| **Critical** | Must fix before merge |
| **Important** | Should fix |
| **Suggestion** | Worth considering |
| **Nit** | Optional polish |

Each finding: location, issue, why it matters, suggested fix. Report coverage: files reviewed out of files in scope, and each skipped file with its reason. A caller-visible behavior change is reported even when it is intentional: what happened before, what happens now, and the location. End with verdict: **Ready to merge** | **Ready with fixes** | **Not ready**

## Acting on review comments

From a person, a bot, or a subagent. A comment is a claim to check, not an order. PR threads: **git-workflow** decides fix, dismiss, or ask; this is how to check each one.

1. Read them all first. One is unclear and could change the others → ask about it before editing.
2. Is it true in this code? Why is the code this way? What would the change break? Does anything use what it asks for?
3. **True** → fix, worst first, in batches, with the related tests. **Wrong** → leave the code and give the file, line, or test that shows it. **Cannot tell** → say what is missing. Conflicts with a user decision → ask.
4. Report one line per comment: fixed, declined with the reason, or open.

## Cross-Skill Routing

| Skill | When |
|-------|------|
| **security-review** | Auth, secrets, user data, public endpoints |
| **db-schema** | Migrations or schema dumps |
| **performance** | N+1 or hot-path concerns |
| **testing-strategy** | Weak test coverage |
| **verify** | AC traceability unclear |
| **refactor** | Non-blocking structure smell |
| **plan** | Multi-file fix needs sequencing |
| **documentation** | Public API or behavior changed |
| **accessibility** | UI a11y issues |
| **git-workflow** | Findings resolved; commits and PR |
| `/deployment` | Verdict ready; user preparing release |

## Anti-Patterns

- Flagging linter-catchable style only
- Reviewing without reading changed lines
- Leaving a changed file unreviewed and unmentioned
- Blocking on taste when behavior is correct
