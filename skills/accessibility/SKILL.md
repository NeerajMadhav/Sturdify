---
name: accessibility
description: >
  Load when building or reviewing UI for WCAG-aligned accessibility — keyboard, screen readers, contrast, ARIA.
  Triggers on: "accessibility", "a11y", "WCAG", "screen reader", "keyboard navigation", "ARIA",
  "accessible form", "color contrast", "focus management", "accessible component".
  Do NOT use for: general UI styling without a11y focus — use frontend instead.
paths: "**/*.{tsx,jsx,vue,svelte,html}"
---

# Accessibility

UI that works for keyboard, screen reader, and low-vision users from the start. Use when a11y is explicit or regulated, or the component is interactive/form-heavy. Follow [GLOBAL.md](../GLOBAL.md) (read it if not in context). [Code](../GLOBAL.md#code) rule: **never cut accessibility.**

## Phase 0: Routing Gate

1. Announce `Active skill: <name> — <one-line goal>`.
2. Another skill fits → stop, name it, hand off. Pure visual polish → **frontend**. Server-only → **backend**.
3. Production outage → user runs `/incident-response`. Release readiness → `/deployment`.

Target = text after the skill name + conversation context.

## Core Principles

1. **Semantic HTML first;** ARIA only where native elements fall short.
2. **Keyboard complete:** every action reachable without a mouse; visible focus (never remove outlines without replacement).
3. **Labels and names** on every input and icon.
4. **Contrast and motion:** check text/UI contrast; respect `prefers-reduced-motion`; no auto-playing media without control.
5. **Test with tools:** axe, Lighthouse a11y, or a manual keyboard pass when available.

## Checklist

- [ ] Interactive elements are `<button>`, `<a>`, or correct role — not div-onClick alone
- [ ] Form fields have associated `<label>` or `aria-labelledby`
- [ ] Images/icons have `alt` or `aria-label` / `aria-hidden` when decorative
- [ ] Focus order logical; no focus traps without escape
- [ ] Error messages linked to fields (`aria-describedby`, `aria-invalid`)
- [ ] Modals: focus moved in, restored on close, `aria-modal` when appropriate
- [ ] Color not the sole indicator of state

## Workflow

1. Read the component and **frontend** patterns in the repo.
2. Fix semantics and keyboard before adding ARIA.
3. Run the project's automated a11y check, if any.
4. Hand visual/layout issues to **frontend**.

## Cross-Skill Routing

| Skill | When |
|---|---|
| **frontend** | General UI implementation |
| **testing-strategy** | a11y regression tests (axe, Playwright) |
| **improvement** | Polish existing UI with a11y gaps |

## Anti-Patterns

- `aria-label` everywhere instead of semantic HTML
