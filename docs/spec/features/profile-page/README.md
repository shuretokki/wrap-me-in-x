---
format: https://specscore.md/feature-specification
status: Implementing
---

# Feature: Profile page

> [SpecScore.**Studio**](https://specscore.studio): | [Explore](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/profile-page?op=explore) | [Edit](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/profile-page?op=edit) | [Ask question](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/profile-page?op=ask) | [Request change](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/profile-page?op=request-change) |
**Status:** Implementing
**Source Ideas:** —

## Summary

A visitor sees who built this site and which projects they made, in one timeline.

## Problem

Our site has a placeholder page. Visitors cannot see who built it or which projects exist, and content cannot change without editing markup.

## Behavior

### Layout

One column holds a banner, a profile picture, a short bio, two tabs and a timeline. Clouds fill both sides on wide screens. Narrow screens show only this column.

Our profile picture and name appear once. While a visitor scrolls,
both shrink and travel into a bar at our screen's top, where a
project count joins them. Scroll position drives this through CSS
scroll timelines, which follow a finger both ways. Activating that
small picture returns to our page's top. Settings floats at our top
right corner, and tabs stick below this bar.

While movement is paused, both scroll away as usual, and our bar
then shows a still copy. A browser without scroll timelines shows
Settings alone in that bar.

With a mouse, [Lenis](https://lenis.dev) smooths wheel scrolling.
Touch devices keep their own scrolling and never download it. It
stays off while movement is paused.

Site owners can set `topBar` to `tabs` in `content/look.json`. Tabs,
Settings and a small profile picture then share one sticky row.

Settings opens a popover below its button, aligned with that button's right edge. Two full-width rows show theme and movement controls with icons and text. Each row meets our minimum touch height. Escape or an outside click closes this panel. Activating a row keeps it open.

Settings grows from its top right corner and fades in over 200 ms. It shrinks back and fades out over 140 ms in browsers that support discrete popover transitions.

With motion enabled, each row's icon and label rise together and fade in from 40% opacity over 180 ms on open and when its label changes. A 40 ms delay staggers entry for our second row.

### Pixel ink

Banner, profile picture and project pictures are plain images. A WebGL2 layer draws each one as square pixels in one ink on paper. Pixels shimmer slowly, and a mouse acts as a lamp. Before a layer draws, CSS tints its image in that same ink. Clicking a banner or profile picture switches between ink and full colour. Each image stays in its markup with a text alternative, and shows as it is when WebGL2 is missing.

### Timeline and media

Projects tab shows each project's date, text, picture and name. Padding keeps each title clear of its picture's notched corner. Actions appear in order: Code, an optional project link, stars and Copy link. At 320 CSS pixels, action icons, star counts and a project link's label fit without horizontal scrolling. Media tab shows only pictures in a grid.

A picture opens from its thumbnail into a full screen viewer with
previous and next actions. Its full size picture is drawn once.
Three nested boxes then slide against each other, which shows a
window that grows from its thumbnail. Only `transform` and
`opacity` change, and all canvases hold still meanwhile. A title
travels letter on letter, and its description fades in near an
end. Closing plays this backwards and returns focus to a
thumbnail. Our page keeps its scrollbar and position. An optional
project link follows `See it on GitHub` in viewer details.

A closing picture aims at whichever part of its thumbnail shows
below our tabs. It fades out there while that thumbnail shows
through.

Our tab panel fills at least one screen below our tabs, keeping
them in place when a visitor switches to a shorter tab.

### End of page

Each tab ends with a short closing line, a link to our profile and
a sea of pixel ink. Dark tones print as ink in both themes, which
lets this sea fade into our page. Where a browser supports scroll
driven animation, ink rises as a visitor reaches our page's end.
It holds still while movement is paused.

### Focus

Notched controls draw a focus ring that follows their stepped
corners, with a paper line inside it for contrast on pictures.
Other controls use a rectangular outline. In forced colours mode,
each control shows a system outline.

### Theme

Colours follow a system preference until a visitor chooses `Dark Mode` or `Light Mode` in Settings. Each label names its destination, and Settings stores a visitor's choice. Light pages are white. Ink, paper and clouds read their colours from our CSS tokens.

If a browser supports View Transitions, our page cross-fades over 260 ms when a visitor switches themes. Other browsers apply colours immediately.

### Motion

Lengths and easing curves are design tokens in `src/styles/motion.css`. Styles use them directly, and `src/lib/motion.ts` reads those same tokens. Clouds fade in once they have drawn.

Motion's DOM functions drive viewer and tab animation. Every call goes through `src/lib/motion.ts`, and lint rules reject a direct import.

Shimmer and clouds move for longer than five seconds, which [WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) allows only with a way to pause them. In Settings, `Disable Motion` and `Enable Motion` let a visitor stop or resume movement and store that choice. A reduced motion preference starts our page paused. While paused, Settings fades in place and its labels change instantly.

### Buttons

Follow and Say hi sit on a coloured base, sink when pressed and
fill with ink under a pointer. Each visit of a pointer rolls their
letters once. Every five seconds, their letters hop one after
another. A hop ends when a pointer arrives, when its button leaves
your screen or when movement is paused. Screen readers get each
label as one plain text.

Post links roll their letters over a dotted line. Icon buttons
show two corners, and Settings turns its dots into a cross while
its panel is open.

### Content

Profile and project text live in JSON files under `content`. A schema checks each file during a build, and a bad file stops that build. Sveltia CMS edits these same files at `/admin/`.

Each project may include one extra link with a label and an HTTPS URL.

Owners can edit `content/look.json` or open **Look** in Sveltia
CMS to choose fonts, a background, starting motion and light or
dark colours. An empty field keeps its default. A plain background
uses page colour and skips loading our cloud shader. A visitor's
stored motion choice takes priority over reduced motion, which
takes priority over site settings.

Our Vite plugin reads default colours from `src/styles/theme.css`
and emits a stylesheet with selected fonts and token overrides.
Each theme requires at least 4.5:1 contrast for text and accent
against page colour. Derived soft text meets that same threshold.

### Live GitHub numbers

A profile may name a GitHub account in `github`. After our page
loads, a visitor's browser sends GitHub two public requests: one for
followers and following, one for up to 100 recently pushed
repositories. Answers replace stored numbers, and stars match a
project by its URL. Stored numbers stay when GitHub refuses, sends an
unexpected answer or leaves out a repository. GitHub allows 60 such
requests per hour for each network address. Without `github`, our page
contacts nobody. Live numbers reach every template through its `Site`
value.

### Profile numbers

`numbers` in a profile lists what shows under its bio, in order:
following, followers, total stars of listed projects and project
count. Without it, following and followers show. An empty list hides
this row, and so does a profile without any of its chosen numbers.

### Templates

Our X interface is a template in `src/templates/x`. It receives one
validated `Site` value and reads nothing else about its owner. Page
title and description come from profile content. No shared code
imports a template, and templates stay independent of each other.

## Acceptance Criteria

### Another person uses our X template

- **WHEN** someone replaces our profile and project files.
- **THEN** a build succeeds, and its pages and scripts hold no name or handle from our own site.

### Visitor opens our page for a first visit

- **WHEN** a visitor opens our page with an empty shader cache.
- **THEN** pictures show their CSS tint while a shared ink program links.
- **AND** on browsers with parallel shader compilation, our page responds to input while ink and cloud programs link.
- **AND** this page creates at most two WebGL2 contexts. Visible pictures print once their program is ready, including when movement is paused.

### Visitor reads our timeline

- **WHEN** a visitor opens our home page.
- **THEN** they see each project in date order, newest first.
- **AND** each title clears its picture's notch, and optional project links appear between Code and stars.
- **AND** a post with four actions fits at 320 CSS pixels without horizontal scrolling.
- **AND** an accessibility scan reports no violations at 320 CSS pixels and on desktop.

### Visitor sees live GitHub numbers

- **GIVEN** a profile names a GitHub account.
- **WHEN** GitHub answers with newer numbers.
- **THEN** followers, following and stars change to those numbers.
- **AND** stored numbers stay when GitHub refuses.

### Visitor opens a picture

- **WHEN** a visitor opens a project picture.
- **THEN** a viewer shows its name, text and code link.
- **AND** any optional project link appears immediately after `See it on GitHub`.
- **AND** Escape closes this viewer and focus goes to a thumbnail of whichever picture was showing.

### Visitor opens a picture that is half behind our tabs

- **WHEN** a visitor opens or closes a picture whose thumbnail is partly behind our tabs.
- **THEN** its window starts and ends at our tabs' lower edge.

### Phone toolbar moves during a picture view

- **WHEN** a phone browser shows or hides its toolbar while a visitor views a picture.
- **THEN** this picture and its dialog keep their size, and controls fit inside visible space.
- **AND** scrolling viewer text leaves our timeline in place, and opening this viewer preserves our timeline width.

### Visitor opens Settings

- **WHEN** a visitor activates Settings.
- **THEN** both controls appear below its button and an accessibility scan reports no violations.
- **AND** when motion is enabled, Settings grows and fades from its top right corner. Each row's icon and label rise and fade together on open and when its label changes.
- **AND** activating either control keeps Settings open.
- **AND** Escape closes Settings and returns focus to its button. Clicking outside also closes Settings.
- **AND** in browsers that support discrete popover transitions, Settings fades out on close and shrinks if motion is enabled.

### Visitor changes theme

- **WHEN** a visitor activates `Dark Mode` in Settings.
- **THEN** dark colours apply and `Light Mode` appears. With View Transition support, colours cross-fade.
- **AND** after a reload, dark colours persist and Settings shows `Light Mode` when reopened.

### Visitor changes tabs by keyboard

- **WHEN** focus is on a tab and a visitor presses an arrow key.
- **THEN** selection moves to a neighbouring tab.

### Visitor scrolls to a picture

- **WHEN** a picture scrolls into view for its first time.
- **THEN** it already shows in one ink.
- **AND** with motion enabled, a light sweeps across each picture source once per page load after 30% of its canvas is visible. Each sweep picks its own direction, bend, speed and strength, then fades into idle shimmer. A picture that starts growing or prints while movement is paused skips its sweep and counts as played.

### Visitor closes a picture

- **WHEN** a visitor closes our viewer while movement plays.
- **THEN** its picture fades into its thumbnail at that same place, with matching titles.

### Phone falls behind for a moment

- **WHEN** a slow device misses several frames in a row.
- **THEN** each picture holds its latest frame, then continues from there without a visible jump.

### Browser has no WebGL2

- **WHEN** a browser cannot create a WebGL2 context.
- **THEN** each picture shows as a normal image.

### Visitor prefers less motion

- **WHEN** a visitor asks for reduced motion.
- **THEN** pictures and clouds hold still.
- **AND** Settings fades in place and its labels change instantly.
- **AND** our viewer opens at full size and fades in and out over 150 ms each way.

### Visitor leaves a button alone

- **GIVEN** movement is on and Follow is on screen.
- **WHEN** five seconds pass.
- **THEN** its letters hop one after another.
- **AND** a pointer arriving on Follow ends this hop and rolls its letters.
- **AND** scrolling Follow off screen ends this hop.

### Visitor pauses movement

- **WHEN** a visitor activates `Disable Motion` in Settings.
- **THEN** shimmer and clouds hold still, and stay still after a reload.
- **AND** activating `Enable Motion` in Settings resumes them.

### Owner writes a broken content file

- **WHEN** a project file misses a required field or uses a non-HTTPS project link.
- **THEN** our build fails and names that file.

### Owner chooses unreadable colours

- **WHEN** text or accent contrast against page colour falls below 4.5:1.
- **THEN** our build fails and reports `content/look.json`, its theme,
  its colour pair and its measured ratio.

## Open Questions

- Which banner and profile pictures replace our temporary ones?
- Who may edit content remotely? Sveltia CMS needs an OAuth application on Cloudflare for that.

---

This document follows the <https://specscore.md/feature-specification>
