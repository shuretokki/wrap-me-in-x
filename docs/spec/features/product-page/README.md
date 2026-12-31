---
format: https://specscore.md/feature-specification
status: Implementing
---

# Feature: Product page

> [SpecScore.**Studio**](https://specscore.studio): | [Explore](https://specscore.studio/app/github.com/shuretokki/wrap-me-in-x/spec/features/product-page?op=explore) | [Edit](https://specscore.studio/app/github.com/shuretokki/wrap-me-in-x/spec/features/product-page?op=edit) | [Ask question](https://specscore.studio/app/github.com/shuretokki/wrap-me-in-x/spec/features/product-page?op=ask) | [Request change](https://specscore.studio/app/github.com/shuretokki/wrap-me-in-x/spec/features/product-page?op=request-change) |
**Status:** Implementing
**Source Ideas:** —

## Summary

Visitors see eight sample portfolios and can open our studio to make a page.

## Problem

Visitors need to see what their own page could look like before making one.

## Behavior

At `/`, a ring of eight sample pages turns round our name. Our name stands inside this ring as solid letters, on one line or on two for a narrow screen. Letters and pages share one space, can cover each other and lean towards a mouse together. A closing ring stands beside our last headline.

- **Scroll:** Our ring unrolls into a flat strip. Headlines appear one at a time. `One page` comes first. `Your work` comes next. `Change it` comes last. Our strip rolls back up near page end.
- **Look:** This page uses our own fonts, icons, buttons and motion. Its ground moves slowly in square dots. Pages at our ring's far side show in one ink.
- **Colour:** Our ground takes its colour from whichever sample is in front, and wipes from one colour to another.
- **Light and dark:** This page follows device settings until a visitor switches modes in our header. Each switch updates text and scenery even when motion stops. A browser remembers this choice across visits when storage is available. In dark mode, our ground is black with dim dots. Text, letters and buttons are white. Sample pages in front keep their own colours. Our page at `/404` looks alike in both.
- **Strip:** pages start right below a headline. One page always comes to rest in our middle, and only scrolling moves them.
- **Controls:** Visitors drag or use `Previous page` and `Next page` to turn our ring. Both buttons and `Stop turning` pause automatic turning, and a screen reader then hears whose page is in front. `Keep turning` starts it again.
- **Drawing:** Our scene stops drawing while nothing changes.
- **Less motion:** Automatic turning starts paused. Our scene switches straight between ring and strip.
- **Fallback:** Browsers without WebGL2 show eight named portfolio pictures in a row. A picture that fails to load leads there too.
- **404:** Our page at `/404` keeps our product look and offers a link home.
- **Address:** Our service shows this page at `/`, on one address with our studio.
- **Studio:** `Make your page` links to `/studio`.
- **Footer:** Privacy, Source and Back to top follow our closing section. Our wordmark stays still in both themes. On touch screens, scrolling can stop at our footer.

## Acceptance Criteria

### Visitor scrolls through examples

- **WHEN** somebody scrolls from top to bottom with WebGL2.
- **THEN** our ring opens into a strip, shows each headline in order and rolls back up.

### Visitor turns pages with a keyboard

- **WHEN** somebody uses `Previous page` or `Next page`.
- **THEN** our ring turns one page and our ground takes its colour from that sample.

### Visitor uses a dark device setting

- **WHEN** somebody opens `/` on a device set to dark, or switches to dark while it is open.
- **THEN** its ground turns black, its text turns white, and no reload is needed.

### Visitor prefers less motion

- **WHEN** somebody opens `/` with reduced motion enabled and WebGL2 available.
- **THEN** `Keep turning` is available from page start.

### Visitor lacks WebGL2

- **WHEN** somebody opens `/` in a browser without WebGL2.
- **THEN** eight pictures show with names that start with `Portfolio of`.

### Visitor makes a page

- **WHEN** somebody follows `Make your page`.
- **THEN** that link leads to `/studio`.

## Open Questions

None at this time.

---

This document follows the <https://specscore.md/feature-specification>
