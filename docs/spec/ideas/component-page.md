---
format: https://specscore.md/idea-specification
status: Draft
---

# Idea: Component Page

**Status:** Draft
**Date:** 2026-12-23
**Owner:** unknown
**Promotes To:** —
**Supersedes:** —
**Related Ideas:** —

## Problem Statement

How Might We inspect component states and replay animations
without navigating a full portfolio page?

## Context

Our setup includes Storybook and sample portfolio content.
Shared CSS defines our look and motion tokens.

## Recommended Direction

Use Storybook with Svelte stories and a pseudo-state addon.
Use sample portfolio content, live CSS tokens, and existing
component controls. Keep accessibility checks enabled.

## Alternatives Considered

- Histoire has a beta release with Svelte support.
- Ladle supports React.

## MVP Scope

- Show individual components and a full timeline.
- Preview supported states, motion, colours, and spacing.
- Keep stories outside site output and unit coverage.
- Exclude stories from dependency orphan checks.
- Build Storybook in standard local and CI checks.
- Require a story for each shared Studio control and feedback part.
- Reserve native form elements and dialogs for their owning parts.
- Use a browser test to check for at most one main action per screen.

## Not Doing (and Why)

- New runtime dependencies. Studio stories use real components.

## Key Assumptions to Validate

| Tier | Assumption | How to validate |
| --- | --- | --- |
| Must-be-true | Look CSS loads. | Build Storybook. |
| Must-be-true | Site output has no stories. | Build our site. |

## SpecScore Integration

- Existing features affected include quality checks.
- Dependencies include Storybook and its pseudo-state addon.

## Open Questions

None.
