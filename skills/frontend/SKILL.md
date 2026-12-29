---
name: frontend
description: >
  UI components, pages, layout, styling, client state, browser behavior. Triggers on: "build this component", "React component", "responsive design", "layout issue", "styling", "frontend bug", "this looks wrong". Do NOT use for: server logic (backend).
---

# Frontend

UI: components, layout, styling, client state, accessibility, browser behavior. Follow [GLOBAL.md](../GLOBAL.md) (read it if not in context); file headers and docs follow its [Code](../GLOBAL.md#code) rules.

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`.
2. Another skill fits → stop, name it, hand off. Server logic, DB, API implementation → **backend** / **api-design**.
3. Production outage → user runs `/incident-response`. Release readiness → `/deployment`.

Target = text after the skill name + conversation context.

## Core Principles

1. **Match the design system:** existing tokens, components, patterns. None yet → pick one established library for the stack (e.g. shadcn/ui, Radix, MUI, Ant Design), record it in `project_context/ui.md`, use it everywhere. Never mix libraries. No inline styles fighting it.
1b. **Professional, not generated:** content-first layouts, one primary action per screen, consistent spacing and type scale, restrained color and radius. Avoid AI defaults: purple/indigo everywhere, heavy gradients, everything rounded, uniform card grids, oversized padding, placeholder copy.
2. **Accessible by default:** semantic HTML (no div soup), labels, focus, contrast, keyboard nav.
3. **Minimal state:** derive when possible; colocate; no needless prop drilling.
4. **Responsive on purpose:** test breakpoints and touch targets.
5. **Performance aware:** lazy load, memoize hot paths, avoid layout thrash.
6. **Validate for the user, not for security:** client rules mirror the server schema/contract (reuse the exported schema when the backend shares the language) so users see errors before submit. The server still decides. Hiding a button is not authorization.
7. **One data layer:** the repo's fetching/cache library (TanStack Query, SWR, RTK Query, Apollo…) or one shared client. Dedupe and cache reads, cancel stale requests, invalidate after mutations, paginate long lists.

## Workflow

### Phase 1: Context

1. Identify framework and styling approach.
2. Read `project_context/ui.md` (UI stack and data layer, design system, states, accessibility target), repo-root `DESIGN.md` when it exists, and `preferences.md`. This work adds screens and `project_context/` exists but `ui.md` is missing → copy `../kickoff/templates/project_context/ui.md`, then fit `maturity.yml` with **maturity-gate** Phase 1. Stack choice not recorded yet → write it to `ui.md` → **Stack & data layer**. Screens exist and `DESIGN.md` is missing → copy `../kickoff/templates/DESIGN.md`, fill it from this product's tokens, and link it from `ui.md` → Design system. Copy another company's design file only when the user named that look.
3. Find similar components to mirror. Clarify: new build, fix, or review. The look or motion is unclear and nothing in the repo settles it → ask for an example (screenshot, recording, similar product) and what to take from it. Follow the idea; do not copy its brand or assets.
4. Apply installed skills: **frontend-ui-engineering** (app screens); **frontend-design** (own visual direction: brand, landing, first-run screens, grounded in the product's subject); **web-design-guidelines** (reviews); **vercel-react-best-practices** (React/Next.js); **vercel-composition-patterns** (React component APIs with many props or variants).

### Phase 1b: Design contract (new screens)

Before building, write 5 lines in the plan unit or `ui.md`: screen's job, primary action, required states (loading, empty, error, no permission), responsive behavior, patterns to avoid. Build against it.

### Phase 2: Implement or review

**Building:** component API (props, events, slots) → structure → behavior → polish → loading, empty, error states → a11y (interactive/form-heavy UI → **accessibility**; otherwise the quick check below).

**Reviewing:** visual/regression risks; state bugs, effect deps, key misuse; a11y and responsive gaps.

### Phase 3: Verify

1. Run dev server / storybook if available.
2. Lint and typecheck touched files.
3. Web UI: run `npx -y impeccable detect --json <changed folders>`, then separately on the dev-server URL for rendered rules (contrast, tiny text; needs Chrome or Edge). Exit 0 = clean, 2 = findings, 1 = could not scan (not a pass). Fix accessibility findings always, and findings that break `ui.md` or principle 1b; a deliberate brand choice (e.g. the brand font) → note it and move on. No browser → folder scan only, say so; no Node or offline → skip and say so.
4. View the rendered screen at desktop and mobile widths (or the `ui-reviewer` subagent). Compare it with the design contract, `ui.md`, and the user's example, zooming into details they named. Fix what is off, then **view it again** after every visual fix, within the [fix-loop budget](../GLOBAL.md#done-loop). Never call a screen done from a view taken before the last change.

## Cross-Skill Routing

| Skill | When |
|---|---|
| **integration** | API data mismatch, unexpected shape, CORS/auth issues |
| **api-design** | Contract needs redesign for the UI |
| **debug** | Component throws, wrong client state |
| **performance** | Render or bundle slowness |
| **accessibility** | WCAG, keyboard, screen reader, ARIA |
| **testing-strategy** | Component or E2E coverage gaps |
| **ai-features** | Screen shows agent chat, streamed tool results, or an approval interrupt |

## Forms and data checklist

- [ ] Field rules match the backend schema/contract (required, length, format, enums); messages say how to fix
- [ ] Server 422 field errors mapped to fields; other errors show a clear message with retry
- [ ] Submit disabled while pending; optimistic updates roll back on failure
- [ ] Auth tokens in httpOnly cookies or the auth library's secure storage — never `localStorage`
- [ ] No secrets or privileged keys in the bundle; only public env vars (`NEXT_PUBLIC_`, `VITE_`)
- [ ] User content rendered escaped (no raw `dangerouslySetInnerHTML` / `v-html` without sanitizing)
- [ ] Dates, numbers, and money formatted for the user's locale and time zone; more than one language required → text in message files, layouts survive longer text and right-to-left
- [ ] Public pages (if any): own title and description, canonical URL, social preview, sitemap; staging and private pages `noindex`
- [ ] When the screen shows agent chat: streamed text, tool results, and shared chat state treated as untrusted; approval controls fire only after the user approves

## a11y Quick Check

- [ ] Keyboard reachable; images/icons named; fields labeled; color not the sole signal

## Anti-Patterns

- Fetch in every child without shared cache
- Client-only validation, or client/server rules drifting apart
- New component file for trivial markup; README or story files nobody requested
