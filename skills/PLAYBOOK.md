# Playbook for doing a task accurately

Follow this on every task. `GLOBAL.md` stays the rule source when the two differ.

## Part 1: Every task

### Step 1: Understand

1. Restate the goal in one sentence.
2. Number every separate ask.
3. Add only the unstated requirements that apply to this product: screens, accounts, stored data, or model calls.
4. Note constraints, preferences, and unfinished work in the tracker Checkpoint.
5. Fill gaps from the code and project context. Ask only when the answer changes what gets built, or the action is irreversible. One question, with a recommended option.

Done when: you can explain the task and what finished looks like.

### Step 2: Look

1. Read the actual files.
2. Reuse an existing helper, component, or pattern.
3. Trace the flow end to end and check the running system when a check can run.
4. Use the project’s real commands from `project_context/ops.md` when that file exists.

Done when: you can name the files that change and why.

### Step 3: Plan

- Bug, rename, or 1–2 files: numbered steps in the reply.
- New feature or 3+ files: write the plan, then wait for approval unless the user already said to plan and build.
- Last step is the proof for each numbered ask.

### Step 4: Do

1. Smallest change that finishes the step. Update every caller, test, and fixture it breaks.
2. Match the surrounding code.
3. Fix the cause. Shared cause: fix once. One wrong caller: fix that path.
4. After a risky edit, run the project’s type-check or equivalent when it has one.
5. Do not delete something until you know what uses it.

### Step 5: Verify

1. Run the project’s real checks. Do not invent `npm run build` or `npm run test`.
2. If the product has screens, look at the rendered result at desktop and mobile widths, including loading, empty, and error when those states exist. Keyboard when the control is interactive. Dark mode when the product has a dark theme.
3. If it has no screens, prove the command, API, or job the same way a user would run it.
4. Re-read the original request and check each numbered ask.
5. Logic you cannot see live needs a test or another proof run.

Done when: each check is `PASS`, `FAIL`, or `INCONCLUSIVE`, with the evidence. `INCONCLUSIVE` is not done.

### Step 6: Report

1. Lead with what is now true.
2. End with a Check | Proof run | Result | Evidence table.
3. Say what was not done or not verified, and why.
4. Never mark `PASS` unless the proof ran in this session.
5. Never commit, push, deploy, or delete config unless the user asked.

## Part 2: When something fails

1. Read the full error.
2. Reproduce it.
3. Narrow the layer: UI, server, data, setup, or environment.
4. One hypothesis, one change.
5. Record Error | Attempt | Resolution in Checkpoint **Errors** (and the plan's **Errors encountered** when a plan is active). The same failure twice means the cause is still wrong. Go back to step 3; do not retry an approach already listed.
6. Check recent changes first.
7. Believe a failing test until the test is shown to be wrong. Do not weaken it.
8. Do not skip a check or hide an error.
9. Stop and ask when the blocker is credentials, permissions, an external service, or a user decision.
10. After the fix, re-run every check for the task. After 3 fix rounds, mark it blocked and ask.
11. A step or unit is done only after its proof passed. A checked plan is not a PASS.

## Part 3: Size

- Small: find every occurrence, change them together, run the project check, then look once if there is a screen.
- Medium: full Part 1, one shared piece reused, a test for new logic, proof for each ask.
- Large: split into parts with their own done checks, finish one part before the next, keep a Checkpoint (Findings + Errors), then sweep for leftovers.

## Part 4: Standing rules

Read before writing. Reuse before building. One change, one check. Prove it in the running system when that system can run. Check empty, error, and loading when those states exist. Search every occurrence when renaming. Ask before deleting data, writing shared storage, publishing, committing, pushing, or deploying. Validate input at the trust boundary. No secrets in code or logs. Say what you did not verify.

## Part 5: Subagents and models

Who owns what and how a small main model works: `GLOBAL.md` → **Subagents and models**.

| Subagent | Job | Writes files | Model |
|----------|-----|--------------|-------|
| `planner` | Plans with steps and substeps | No | inherit |
| `architect` | Design review: boundaries, scale, operability | No | inherit (strongest) |
| `implementer` | One plan unit | Yes | inherit |
| `verifier` | Run proofs and checks | No | `composer-2.5` (fast) |
| `reviewer` | Fresh-context diff review | No | inherit |
| `security-auditor` | Auth, tenancy, secrets, input | No | inherit |
| `data-reviewer` | Migrations, queries, tenant isolation | No | inherit |
| `ui-reviewer` | Rendered UI and accessibility | No (uses the browser) | inherit |
| `evaluator` | AI evals against baseline | No | `composer-2.5` (fast) |
| `explorer` | Fast "where is X" | No | `composer-2.5` (fast) |
| `debugger` | Root cause of failures | Yes | inherit |

`composer-2.5` is a Cursor model; the installer maps it to `haiku` for Claude Code. Clients without subagent files run the same roles inline. Pin a `model:` only with an exact model ID.

**Model fit:** strongest model for kickoff, architecture, planning, security, review, and hard debugging; a strong coding model for implementation; a fast model for searches and running checks.

## Part 6: Short form to paste into another model

```
TASK: <one-sentence goal>

1. UNDERSTAND
   - Number every separate ask.
   - Add unstated requirements only for parts this product has.
   - Note constraints, preferences, and unfinished work.
   - Ask only when the choice changes what gets built.

2. LOOK
   - Read the files. Reuse what already exists.
   - Trace the flow and check the running system when a check can run.
   - Use the project's real commands.

3. PLAN
   - Bug or 1-2 files: numbered steps in the reply.
   - New feature or 3+ files: plan, then wait for approval.
   - Last step proves each numbered ask.

4. DO
   - Smallest change that finishes the step.
   - Type-check when the project has that command.

5. VERIFY
   - Run the project's real checks.
   - Screens: desktop and mobile, plus loading, empty, and error when those states exist.
   - No screens: prove the command, API, or job.
   - Every numbered ask has PASS, FAIL, or INCONCLUSIVE.

6. REPORT
   - What is now true.
   - Check | Proof run | Result | Evidence.
   - What was not done or not verified, and why.

IF SOMETHING FAILS:
   Read the full error, reproduce, narrow the layer, one hypothesis
   at a time, record Error|Attempt|Resolution, never repeat a failing
   action unchanged, no silent workarounds, stop and ask after 3 fix rounds.
```
