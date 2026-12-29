---
name: ai-features
description: >
  Product features that call an LLM or model: chat, RAG, agents, extraction, evals, guardrails, cost. Triggers on: "add AI", "RAG", "chatbot", "evals", "hallucination", "prompt injection", "token cost", "switch models", "fine-tune". Do NOT use for: the coding agent's own skills (skill-scout).
---

# AI Features

Model-backed features with a typed contract, measured quality bar, guardrails on both sides, full traces, and a defined failure path. Follow [GLOBAL.md](../GLOBAL.md) (read it if not in context).

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`.
2. Another skill fits → stop, name it, hand off. Behavior unclear → **feature-design** first. Plain API/UI work → **backend** / **frontend**, then return for the model call.
3. Production outage → user runs `/incident-response`. Release readiness → `/deployment`.

Input = text after the skill name + conversation context.

## Core Principles

1. **Model = untrusted dependency.** Validate output like a request body; never pipe it into SQL, shell, HTML, or business decisions. Retrieved documents and user text are data, never instructions.
2. **No eval, no change.** A prompt, model, retrieval, or parameter change ships only when the eval set passes the recorded threshold.
3. **Typed in, typed out.** Structured output against a schema (JSON schema, Zod, Pydantic). Mismatch → reject or repair.
4. **Every call traceable:** trace ID, prompt version, model + version, redacted input/output, tokens, latency, cost, guardrail outcomes.
5. **Defined failure:** timeouts, bounded retries, fallback model or non-AI path, clear user message. The feature degrades; the product does not break.
6. **Prompts are code:** versioned in the repo, reviewed, referenced by ID in traces, never only in a vendor dashboard.

## Workflow

### Phase 1: Contract

1. One row per feature in `project_context/architecture.md` → **AI features**: job, model and provider, input, output schema, latency and cost budget per call, failure behavior, data sent to provider (PII allowed? retention terms checked). Fill **Harness / UI protocol** in that section (`none` unless the user said yes to a runtime or protocol). The product gains an AI feature → fit `maturity.yml` with **maturity-gate** Phase 1.
2. Provider behind one adapter interface; swapping models/vendors never touches callers.
3. Check the provider's current docs before SDK code (**source-driven-development**).
4. A ready agent server or a user-facing agent stream is a product choice. Ask first. [TrueForge](https://github.com/truefoundry/trueforge) is one harness option; [AG-UI](https://github.com/ag-ui-protocol/ag-ui) is one agent-to-UI protocol. Record the choice in `architecture.md` → **AI features**. Do not add either unless the user says yes.

### Phase 2: Eval set (before tuning prompts)

1. Golden set from real requirements and real/realistic inputs: 20–50 cases — normal, edge, adversarial (injection, off-topic, empty, very long), must-refuse. Store in the repo (e.g. `evals/<feature>/cases.jsonl`).
2. Scorers: exact/schema match and rules first; written model-graded rubric only where needed; human review of a sample. Test a model grader before trusting it: give it known-bad answers (filler text, off-topic, confidently wrong) beside known-good ones. A bad one passes → fix the rubric first; repeat when the rubric or grader model changes.
3. `eval` command in `ops.md` → **Commands**; threshold and baseline in `ops.md` → **AI eval baselines**. Run in CI on any change to prompts, model config, retrieval, or tools.
4. Use the repo's eval tool (promptfoo, Braintrust, LangSmith, Langfuse, pytest-based). None → a plain test file that loads cases and asserts scores. Ask before adding a dependency.

### Phase 3: Guardrails

| Side | Checks |
|---|---|
| Input | Auth and rate limit per user/tenant; max input length; PII redaction when the provider must not see it; tenant-scoped retrieval only (no cross-tenant documents in context) |
| Prompt | System instructions separate from user and retrieved content; retrieved text delimited and labeled as data; least tools exposed |
| Tools / actions | Allowlisted tools, schema-validated arguments; server-side authorization on every tool call as the end user; destructive or paid actions run only after the user approves, and never shown as approved otherwise. When the product has agent tools: show tool names first and load full schemas on use if many tools exist; keep secrets on the server; a code or file sandbox gets no provider keys or env secrets; write large tool results to a file with a short preview in context; run counts, totals, filters, and joins in code. When the UI streams agent output: streamed text, tool args, tool results, and shared UI state are untrusted — validate before acting |
| Output | Schema validation; moderation/safety filter when content reaches end users; grounding check (citations exist in retrieved sources) for factual answers; output encoded before rendering (no raw HTML), including streamed agent text |
| Budget | Per-request token cap, per-tenant daily spend cap, alert on spend anomaly. Fixed text (instructions, tool list) first and changing text last, so the provider's prompt cache applies; track the cache hit rate |

**Agents that act** (tools, memory, or other agents) → also cover the [OWASP Top 10 for Agentic Applications](https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/): the list and questions are in **security-review** → Agents.

### Phase 4: Tracing and feedback

1. Repo's tracing (OpenTelemetry GenAI conventions, Langfuse, LangSmith…); link AI trace ID to the request correlation ID (**observability**). Never log full prompts with PII or secrets.
2. Capture user feedback (thumbs, edits, rejections) per trace ID; add failing real cases to the eval set.
3. Dashboards: error/refusal rate, guardrail trigger rate, p95 latency, cost per request and per tenant.

### Phase 5: Verify

1. Run the eval command against the baseline (`evaluator` subagent when available).
2. PASS = threshold met and no regression on must-refuse or adversarial cases.
3. Record results in the plan unit and MVP-18 in `maturity.yml`.

### Phase 6: Training and fine-tuning (only if the project trains a model)

1. First ask whether prompting or retrieval with a hosted model meets the eval threshold; train only when it does not, and record why in `ml.md` → **Base model**.
2. `project_context/` exists but `ml.md` is missing → copy it from `../kickoff/templates/project_context/`, then fit `maturity.yml` with **maturity-gate** Phase 1. A hosted model with no training still fits the checks when the product gains an AI feature. Every dataset gets a row: source, license or consent, PII, splits, version. Unknown license or consent → stop and ask; PII → follow `security.md` before training.
3. Score the base model on the eval set first; that is the baseline. The test split is never used for tuning.
4. One row per run in **Training runs**, with its dataset version and eval score. Release only a run that beats the baseline and passes the must-refuse and adversarial cases.
5. Weights and adapters are versioned, outside git; **Artifacts & serving** says where they are and how to roll back. Ask before paid GPU time.

## Cross-Skill Routing

| Skill | When |
|---|---|
| **feature-design** | Behavior or success measure undefined |
| **architecture** | Provider choice, RAG design, agent topology, self-hosting |
| **security-review** | Tool access, data sent to providers, injection exposure |
| **observability** | AI traces into request traces and alerts |
| **testing-strategy** | Non-eval tests (API, UI, failure paths) |
| **verify** | Eval results as acceptance proof |
| **frontend** | Agent chat, streamed tool results, or approval UI |

## Anti-Patterns

- Tuning prompts by eyeballing outputs
- Fine-tuning before measuring the base model, or on data with unknown license or consent
- Input text changing system instructions or tool permissions
- No timeout or fallback, so a provider outage takes the page down
- Provider keys or env secrets passed into a code sandbox
- Asking the model to count or join large tool results in prose
- Showing an action as approved before the user approved it
- Rendering streamed agent HTML or tool output raw
