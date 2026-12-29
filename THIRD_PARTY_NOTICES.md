# Third-party notices

**Credit rule:** for every external skill, ruleset, idea, standard, or other third-party material used in Sturdify — whether or not it is named in this file — credit for that part goes **only** to the original person, authors, or organization. Being left off this list does **not** move that credit to Sturdify.

Sturdify's MIT license (`LICENSE`) covers only Sturdify's own original work. It does not claim ownership of third-party material, and using Sturdify does not transfer their credit to Sturdify. When an unlisted source is found, add a row here; until then, credit still belongs to them. Origin map: `SOURCES.md`.

## Bundled skills (copied into `.agents/skills/`)

Offline fallbacks, versions pinned in `skills-lock.json`. Their original licenses apply.

| Skills | Source | License / copyright |
|--------|--------|---------------------|
| api-and-interface-design, ci-cd-and-automation, constraint-driven-development, frontend-ui-engineering, security-and-hardening, source-driven-development | [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) | MIT, Copyright (c) 2025 Addy Osmani |
| supabase, supabase-postgres-best-practices | [supabase/agent-skills](https://github.com/supabase/agent-skills) | MIT, Copyright (c) 2026 Supabase |
| vercel-composition-patterns, vercel-react-best-practices | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | MIT (declared in each SKILL.md), Vercel |
| frontend-design | [anthropics/skills](https://github.com/anthropics/skills) | Apache-2.0, full text in `.agents/skills/frontend-design/LICENSE.txt` |

`web-design-guidelines` ([vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills)) declares no license, so it is **not** bundled. The installer may download it from its source at install time; credit stays with that source.

## Downloaded at install (not shipped in this repo)

| Skill | Source | Notes |
|-------|--------|-------|
| web-design-guidelines | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | Core; no bundled copy |
| graphify (ask-first) | [Graphify-Labs/graphify](https://github.com/Graphify-Labs/graphify) | Apache-2.0; only when the user says yes |
| archify (ask-first) | [tt-a1i/archify](https://github.com/tt-a1i/archify) | Apache-2.0; only when the user says yes |
| fast-anything (ask-first) | [EL4CTEO/fast-anything](https://github.com/EL4CTEO/fast-anything) | Apache-2.0 or MIT; only when the user says yes; CLI via npm, not bundled |

Any other skill the installer or `skill-scout` pulls from a third-party repo keeps that repo's license and credit.

## Adapted rules and ideas (rewritten into kit skills; not a verbatim copy)

Credit for these ideas goes only to the sources below. Sturdify rewrote them into its own files.

| Material | Source | License / copyright | Where used in Sturdify |
|----------|--------|---------------------|------------------------|
| Ponytail ("lazy senior dev") | [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) | MIT, Copyright (c) 2026 DietrichGebert | `skills/GLOBAL.md` **Code** / closing skipped-risk lines; `templates/AGENTS.block.md` |
| Verification loop, continuous learning, agent roles | [affaan-m/ECC](https://github.com/affaan-m/ECC) | MIT, Copyright (c) 2026 Affaan Mustafa | `verify`, `learn`, `agents/*.md` |
| Bug feedback loop; independent expected values and faithful fakes (`diagnosing-bugs`, `tdd`) | [mattpocock/skills](https://github.com/mattpocock/skills) | MIT, Copyright (c) 2026 Matt Pocock | `debug`, `testing-strategy`, `agents/debugger.md` |
| Checking review comments before acting (`receiving-code-review`) | [obra/superpowers](https://github.com/obra/superpowers) | MIT, Copyright (c) 2025 Jesse Vincent | `code-review` |
| Bounded repair loop | [DenisSergeevitch/agents-best-practices](https://github.com/DenisSergeevitch/agents-best-practices) | MIT, Copyright (c) 2026 Denis Shiryaev | `verify`, `execute` |
| Capture only verified lessons (`ce-compound`) | [EveryInc/compound-engineering-plugin](https://github.com/EveryInc/compound-engineering-plugin) | MIT, Copyright (c) 2025 Every | `learn`, `compound` |
| Requirements and architecture before code | [bmad-code-org/BMAD-METHOD](https://github.com/bmad-code-org/BMAD-METHOD) | MIT, Copyright (c) 2025 BMad Code, LLC (BMad™ / BMad Method™ trademarks stay with BMad Code, LLC; not used as Sturdify's product name) | `kickoff` |
| Prefer trusted / high-install skills, ask otherwise | [vercel-labs/skills](https://github.com/vercel-labs/skills) — `find-skills` | MIT, Copyright (c) 2026 Vercel, Inc. | `skill-scout` |
| Never lower the quality bar | [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) — `constraint-driven-development` | MIT, Copyright (c) 2025 Addy Osmani | `quality-gate` |
| Split work into reviewable PRs; keep a PR merge-ready (conflicts → threads → CI); fresh-context second-opinion review | [Cursor](https://cursor.com) built-in skills `split-to-prs`, `autopilot`, `review-bugbot`, `review-security` | No license declared; ideas only, rewritten — no text copied | `git-workflow`, `code-review`, `security-review` |
| LLM council: independent lenses, anonymized peer review, chairman synthesis | [aiwithremy/claude-skills-llm-council](https://github.com/aiwithremy/claude-skills-llm-council) (Ole Lehmann), method from [karpathy/llm-council](https://github.com/karpathy/llm-council) | No license declared in either; ideas only, rewritten — no text copied | `architecture`, `brainstorm` |
| Back-of-envelope capacity estimate; cache stampede prevention | `system-design` skill by maddhruv ([AbsolutelySkilled](https://github.com/AbsolutelySkilled/AbsolutelySkilled)) | MIT (declared in its SKILL.md) | `architecture`, `performance` |
| Agent harness practices: sandbox secrets, deferred tools, large-result offload, aggregates in code | [truefoundry/trueforge](https://github.com/truefoundry/trueforge) | MIT, TrueFoundry | `ai-features`, `architecture` (ideas only; runtime not bundled) |
| Agent-to-UI trust rules: untrusted streamed output; consent before side effects | [ag-ui-protocol/ag-ui](https://github.com/ag-ui-protocol/ag-ui) | MIT, CopilotKit / AG-UI | `ai-features`, `frontend`, `security-review` (ideas only; protocol and SDKs not bundled) |
| Agent ids, skill folders, and home markers | [vercel-labs/skills](https://github.com/vercel-labs/skills) agent table | MIT, Copyright (c) 2026 Vercel, Inc. | `skills/skill-scout/manifest.json` → `other_clients` |
| Agent risk list ASI01–ASI10 | [OWASP Top 10 for Agentic Applications 2026](https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/) | OWASP GenAI Security Project; risk names referenced, checks written by Sturdify | `security-review`, `ai-features` |
| Proof-gated performance: private trial, noise-clear speedup, time with memory, undo | [EL4CTEO/fast-anything](https://github.com/EL4CTEO/fast-anything) | Apache-2.0 or MIT | `performance` (ideas only); CLI/skill ask-first via `skill-scout` |

## Public standards and tool docs (referenced, not copied)

These are named so readers know where a practice comes from. Credit for the standard or tool belongs to its publisher.

| Reference | Publisher / home | Used in |
|-----------|------------------|---------|
| OWASP ASVS ideas; OWASP Top 10 for LLM Applications | [OWASP](https://owasp.org/) | `security-review`, `ai-features` |
| OpenTelemetry GenAI conventions | [OpenTelemetry](https://opentelemetry.io/) | `ai-features`, `observability` |
| RFC 9457 (Problem Details) | IETF | `api-design` |
| Twelve-Factor App ideas | [12factor.net](https://12factor.net/) | `backend`, `architecture` |
| Knip, Vulture, deptry docs (baseline / ratchet patterns) | Each project's docs | `dead-code`, `quality-gate` |
| SkillSpector skill security scanner (Apache-2.0; invoked if installed, not bundled) | [NVIDIA/SkillSpector](https://github.com/NVIDIA/SkillSpector) | `skill-scout`, `install.mjs` |
| Impeccable `detect` design checker (Apache-2.0; run via npx, not bundled) | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | `frontend`, `agents/ui-reviewer.md` |
| Cursor / Claude Code / Codex subagent and skills docs | Cursor, Anthropic, OpenAI | `agents/*.md`, installer layout |

## Catch-all (unlisted sources)

Even if we have not mentioned a particular external skill, ruleset, idea, tool, or standard in this file, **that credit goes only to the original person or organization** for that part. Omitting a name is a documentation gap, not a claim of authorship. Prefer adding a row here when one is found. See `SOURCES.md` for the origin map of kit skills.

## MIT License text

Applies to every MIT entry above, with that entry's copyright line.

```
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
