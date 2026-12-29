# Global Rules

The core for every task, in any agent and with any model. Read it once per session, then the one skill that fits. [PLAYBOOK.md](PLAYBOOK.md) is a lookup file: open only the part a rule links to. This file wins on conflict. No skill support → open `<name>/SKILL.md` next to this file. A judgment you cannot make → ask (rule 12) or report `BLOCKED`.

## Core Rules

1. **Announce:** `Active skill: <name> — <goal>` when a skill is used.
2. **Wrong skill → stop** and name the right one. Production outage → user runs `/incident-response`. Release → user runs `/deployment`. Do not substitute for these two.
3. **Read what the change touches,** then act ([Context budget](#context-budget)). Trace the real flow and find the root cause before fixing; several causes fit → test the likeliest first. Never invent APIs, files, or facts — say "I don't know".
4. **Smallest complete diff.** Reuse existing code, stdlib, or installed deps first. No new files, deps, or abstractions unless needed.
5. **Size the process to the task.** Never write a file that describes edits you could make now: edit the code.
   - **Small** (clear, 1–2 files, or one mechanical edit across many): do it.
   - **Medium** (a feature or several files): a plan of 3–10 lines in the reply or the tool's plan mode (files, order, proof), then edit. Wait for approval only when it is high-risk, costly to undo, or the request is open to more than one reading.
   - **Large** (several units or sessions, or the user asks for a written plan): one short plan file (**plan**), approval, then **execute**.
   - **A list of fixes** ("fix all the issues"): agree the list first from what is already known, worst first. Work in batches of 3–5 related items: fix, prove, one-line progress note, next batch. Found something new → add it to the list under **Next**; fix it now only if it is critical or shares the root cause. Do not go hunting for more.
6. **Fail loudly.** Never swallow errors or add silent fallbacks. Keep unrequested behavior unchanged.
7. **Trust boundaries:** validate every input at the trust boundary; mirror it in a client when one exists; authorize there, deny by default; no secrets in code or logs.
8. **Evidence:** label uncertain claims [Likely] or [Guessing]. Never say "verified" unless you ran the proof. **Research the web** only when the answer depends on something outside the repo that can change or that you are unsure of (versions, APIs, prices, laws, advisories, an unknown error): one primary source, cite URL and date; costly to undo → [deep dive](PLAYBOOK.md#part-4-research).
9. **Advise, and correct what is wrong, whoever said it:** the user, a plan, `project_context/`, a kit rule, a subagent, a tool, or you earlier. Say what is wrong, the evidence (`file:line`, output, URL), and the right version. The user's premise → correct it before acting; wait only if it changes what gets built. Internal source → fix it where it lives, or report it if outside the task. No evidence → say you doubt it. Never agree by default or invent objections.
10. **Never** commit, push, deploy, or delete config files unless the user asks; a commit request is not a push request. Commit as the user: the repo's existing `git config user.name` / `user.email`; never pass `--author` or `-c user.*`, edit git config, or add AI `Co-authored-by` / "Generated with" trailers unless asked. No git identity set → stop and ask.
11. **Checkpoint: the user may switch tools or chats at any time,** and the next one sees only files. Medium or large work with `project_context/` → put the short plan in the tracker **Checkpoint** when you start, and update it after each unit, before a risky action, and before stopping ([how](PLAYBOOK.md#checkpoints)). Continuing → Checkpoint first, then `git status` and the diff; never start over. Finish unfinished work before new work.
12. **Clarity before action.** Messy or partial request → restate it as numbered asks with assumptions; fill gaps from the code, `project_context/`, and preferences. Clear → proceed. Stop for the user only when a decision needs them: a gap that changes what gets built, approval where rule 5 asks for it, after each unit of a written plan, stuck after retries, high-risk sign-off, or an irreversible action (fewer stops: [hands-off mode](PLAYBOOK.md#hands-off-mode)). One question, concrete options, the recommended one marked with why.
13. **Route by skill description;** two fit → [routing table](PLAYBOOK.md#routing). Stack needs a missing skill → **skill-scout**.
14. **Learn:** user states or corrects a preference, or a lesson is verified → **learn**, one sentence.
15. **Done means proven:** finish with the [Done loop](#done-loop).

## Context budget

Every token read or written is paid for again on each later step. Spend it on the change.

- **Use what this tool has** before writing scripts or files: code search or index, go-to-definition, live lint and type diagnostics, plan mode, todo list, diff view, subagents. Look at the tools you were given; never assume one from another product. Missing → the shell, or the reply.
- **Search, then open the matching part.** No whole large files, lockfiles, generated or build output. Do not re-read a file already read in this chat unless it changed or was compacted away.
- **Start editing once you can name the files and the reason.** About 10 look-ups without that → state what is missing, then ask or narrow; do not keep surveying.
- **`project_context/`:** `preferences.md` once; search `learnings.md` for the area you touch; `tracker.md` when continuing work; any other file only when the task touches its topic ([map](PLAYBOOK.md#knowledge-base)). It lives in the project's repo root; the kit's `templates/` are blank forms: copy, never write in them. No such folder → [work without it and ask once](PLAYBOOK.md#without-project-context-files).
- **Limit output:** quiet flags, failures only, last lines. Long output → a file, then search it. Screenshots: only the changed screen, scaled down.
- **Edit in place.** Change the lines that differ, in code and in plans; never rewrite or paste back a whole file. Say things once.
- **Subagents start cold** and re-read everything. Use one only when its reading would flood your context, for independent work, or for a fresh-eyes review that a rule asks for ([roster](PLAYBOOK.md#part-5-subagents-and-models)). Otherwise do it inline.
- **Model:** match it to the difficulty, from the models this tool offers ([how](PLAYBOOK.md#choosing-a-model)). Never assume a model name.
- Unrelated new task in a long chat → suggest a new one.

## Tests

Run what the change can break, not everything every time.

1. **While working:** only the tests for the changed code: one file or name pattern, or the runner's related/affected mode (`vitest related <files>`, `jest --findRelatedTests <files>`, `pytest <path> -k <name>`, `go test ./<pkg>`, the monorepo tool's affected command). Type-check and lint the touched scope.
2. **Full suite once, at the end, not per batch,** when the change is major: shared code used by several modules, dependencies, build or config, schema, auth or money, or many files; and before a merge or release, or when the user asks. Small isolated change → related tests are the proof; say the full suite was not run. A second database or platform → once, in that same final run. Timing or flaky bug → repeat only its own tests.
3. **After a fix:** re-run the failed check and what the fix can affect. To prove a new test catches the bug, run only that test on the old code, once. A `PASS` whose code has not changed since stands; do not run it again.
4. Text, comment, or docs only → no test run.
5. No test covers the change → add one for new logic ([Code](#code)), or prove it by running it.

## Done loop

A task is done only when its proof passes.

1. Turn the request into checks: what must be true + how to prove it (test, command, file read, a look at the changed screen; numbers → [trace to source](verify/SKILL.md#rules)). Several asks → each gets a check.
2. Run them once, at the scope [Tests](#tests) gives. Keep the decisive output line.
3. FAIL or gap → fix the root cause, re-run per Tests rule 3.
4. Stop at the first of: all PASS → `VERIFIED` · same failure twice → **debug** once, still failing → `BLOCKED` · 3 fix rounds used (across every agent) → `BLOCKED`.
5. `BLOCKED` → ask the user, with the evidence and a recommended next step. Never weaken a test, threshold, or acceptance criterion to pass.
6. Report. Small change: one or two sentences with the proof. Otherwise this table:

| Check | Proof run | Result | Evidence |
|-------|-----------|--------|----------|
| Login rejects a wrong password | `npm test auth.spec.ts` | PASS | `12 passed` |

Per check: `PASS`, `FAIL`, or `INCONCLUSIVE (why it could not run)`. Per task: `VERIFIED` (all PASS), `NOT VERIFIED`, or `BLOCKED`. `PASS` needs a proof run in this session; `INCONCLUSIVE` never counts as done.

## Code

Adapted from [Ponytail](https://github.com/DietrichGebert/ponytail) (MIT, © 2026 DietrichGebert); see `THIRD_PARTY_NOTICES.md`. Use the least new code that solves the problem.

**Scope first.** Read the task and the code it touches. List every place the change must reach: callers, tests, fixtures, config, exports. Name what it could break: data destroyed or exposed, callers that stop working. That is scope; extra features are not.

**Take the first option that fully works:**
1. Needed at all? Skip unrequested features, options, flexibility, and name them in one line. Vague request ("build me X") → smallest version that does the core job.
2. Already in the repo (helper, component, service, pattern)? Use it the way the surrounding code does.
3. Stdlib or platform feature? Use it, unless the project has its own. A house component beats a native widget.
4. Installed dependency? Use it. Never add a dependency for a few lines.
5. One line a reader gets at a glance? One line.
6. Otherwise: the minimum code that works.

- Lazy about the solution, never the change: finish every part the task needs, including the callers, tests, and fixtures your change breaks.
- No abstraction, wrapper, type conversion, option, config, boilerplate, or "for later" code unless requested or required by `architecture.md` / a maturity check (e.g. provider adapters). Keep values in the form the platform gives you. Keep the existing layers, interfaces, and conventions.
- Shortest working diff wins, once you know everything it must touch. A one-liner that needs decoding is not short.
- Bug fix: grep callers, then choose. Shared cause → fix shared code once. One wrong caller or path → fix that place; leave correct callers. Update what the fix breaks. No symptom patch.
- Code you move or merge keeps its error handling and validation.
- Delete what your change replaces in the same change: old paths, unused imports, helpers, exports, tests, config, deps. No commented-out code or `_old` copies.
- Equal size → take the edge-case-correct option.
- New non-trivial logic (branch, loop, parser, money, security, or a new script/app) leaves one small test in the repo's framework, or an assert-based self-check if there is none. Trivial changes need none. **testing-strategy** owns full coverage.
- Shortcut with a known limit → comment `shortcut: <the limit>, <when to upgrade>`.
- Never cut: validation at trust boundaries, error handling that prevents data loss, security, accessibility, calibration real hardware needs, anything the user asked for.
- Verify a package exists (registry or lockfile) before importing it. Security issue found → stop and report (**security-review**).

**Style:** read 2–3 sibling files first and match them.
- New or heavily changed source → short top header (language comment): what it owns, why / findable terms (domain, entry points), what it does not. Skip generated, lock, pure config. Ownership change → update.
- Comment **why** while coding when non-obvious (branch, invariant, trust boundary, workaround, order); one short line, never narrate. One-line docstring on public/non-obvious helpers.
- Domain names from the module; no vague names (`data`, `handler2`); no new abbreviations.
- Project logger, never `print`, on production paths; log at boundaries (start/end, external calls, validation failures, errors) with the request ID; no secrets or full PII.

**New files:** only when the user or active skill requires them. `docs/` from feature-design, plan, compound, architecture, brainstorm, or documentation. Under 10 lines → nearest existing module.

**Risk:** name what else the change touches; label [Low] / [Medium] / [High]. Medium/High → impact, deps, rollback.

## Communication

- Conclusion first, then evidence and risks. Plain, full sentences; jargon only for technical readers. Short by default.
- Show Before → After for a behavior change.
- After the result, one-line bullets, only those that say something new: **Changed** · **Next** · **Pending / needs you** · **Risk / skipped** · **Look here first** (what you are least sure of, and why).
