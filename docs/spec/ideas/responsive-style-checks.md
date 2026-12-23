---
format: https://specscore.md/idea-specification
status: Draft
---

# Idea: Responsive Style Checks

**Status:** Draft
**Date:** 2026-12-21
**Owner:** unknown
**Promotes To:** —
**Supersedes:** —
**Related Ideas:** —

## Problem Statement

How Might We catch CSS and mobile layout regressions before designing new pages?

## Context

Source lint catches token and selector violations. A browser test can catch page overflow and accessibility violations that lint cannot see.

## Recommended Direction

Use strict Stylelint rules for authored CSS and Browserslist for compatibility warnings. Run Playwright and axe against a production preview. Report compiled CSS metrics with Wallace before setting budgets.

## Alternatives Considered

- CSS lint alone cannot check rendered reflow.
- Snapshot comparison adds upkeep before page design settles.
- Lighthouse budgets need a measured baseline.

## MVP Scope

Check that home loads, shows its main heading, fits its viewport, and passes an axe scan. Run desktop, 320 CSS pixel touch, and landscape profiles.

## Not Doing (and Why)

- New layout or controls; this work tests our existing page.
- CSS budgets; collect a baseline first.
- A claim of device support from emulation; browser chrome, keyboard, and safe areas need phone tests.

## Key Assumptions to Validate

| Tier         | Assumption                               | How to validate                       |
| ------------ | ---------------------------------------- | ------------------------------------- |
| Must-be-true | Home can reflow at 320 CSS pixels.       | Run Playwright on a production build. |
| Should-be-true | Authored rules allow our shared tokens. | Run Stylelint against CSS and Svelte. |
| Might-be-true | CSS metrics can guide future budgets.   | Record one build as a baseline.       |

## SpecScore Integration

- **New Features this would create:** Responsive verification.
- **Existing Features affected:** Strict styles.
- **Dependencies:** Strict Stylelint policy, Playwright, axe, Wallace.

## Open Questions

- Which real phones should form our release smoke test?

---

*This document follows <https://specscore.md/idea-specification>.*
