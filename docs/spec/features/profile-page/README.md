---
format: https://specscore.md/feature-specification
status: Implementing
---

# Feature: Profile page

> [SpecScore.**Studio**](https://specscore.studio): | [Explore](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/profile-page?op=explore) | [Edit](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/profile-page?op=edit) | [Ask question](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/profile-page?op=ask) | [Request change](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/profile-page?op=request-change) |
**Status:** Implementing
**Source Ideas:** —

## Summary

A visitor sees who built this site and what they made, in one timeline.

## Problem

Our site has a placeholder page. Visitors cannot see who built it or what that person made, and content cannot change without editing markup.

## Behavior

### Layout

One column holds a banner, a profile picture, a short bio, two tabs and a timeline. A background fills both sides on wide screens. Narrow screens show only this column.

Our profile picture and name appear once. While a visitor scrolls,
both shrink and travel into a bar at our screen's top, where a
post count joins them. Scroll position drives this through CSS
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

Settings opens a popover below its button, aligned with that button's right edge. Two full-width rows show theme and movement controls with icons and text. Each row meets our minimum touch height. Escape or an outside click closes this panel. Changing a preference keeps it open.

An owner can add a profile link labeled `Privacy` with a path of
`/privacy`. Settings puts this link below its controls. It stays out
of social links and automatic contact and follow buttons.

Settings grows from its top right corner and fades in over 200 ms. It shrinks back and fades out over 140 ms in browsers that support discrete popover transitions.

With motion enabled, each row's icon and label rise together and fade in from 40% opacity over 180 ms on open and when its label changes. A 40 ms delay staggers entry for our second row.

### Bio

A bio shows four lines at most. A longer one gets a `Show more` button.

### Links, experience and CV

Links to other places share one row and one style with a location below a bio, each with an icon. No link is required, and none counts as a main one. A CV follows them and downloads a PDF. Roles show their place and years, newest first. Three show at once, and a button shows more. Each part shows only when an owner fills it in.

### Pixel ink

Banner, profile picture and post pictures are plain images. Site owners can turn this effect off or change its pixel size. A WebGL2 layer draws each one as square pixels in one ink on paper. Pixels shimmer slowly, and a mouse acts as a lamp. Before a layer draws, CSS tints its image in that same ink. Clicking a banner, a profile picture or an opened picture switches between ink and full colour. Owners choose which one shows first, for all pictures or one post, and can turn clicks off. See-through parts of a picture stay empty. Each image stays in its markup with a text alternative, and shows as it is when WebGL2 is missing.

### Timeline and media

Our first tab lists work as posts. Its name is `Work` unless `workLabel`
says otherwise. Up to four posts marked `pinned` come first in owner
order, with a Pinned label above each author line. All remaining posts
follow in owner order, including any extra posts marked `pinned`.

A post needs a title, text, a picture or a player. Posts without titles
have no heading. Their accessible names, viewer labels and default
alternative text use up to about 40 characters of whole opening words,
or `Post` when no words are available. Posts can also show dates and
links. Role and Result appear below post text when present, regardless
of pin status. A picture viewer shows these fields alongside credits.
Up to four pictures share one frame, with a count for any extra
pictures. Each title uses one size and appears above its text. Post
actions start together with a fixed gap and wrap on narrow screens. Links
use their address as a name unless they carry a label. Stars appear
only for a linked repository that GitHub listed.

Media shows post pictures in a grid, in Work order. In Work, viewer
navigation also includes pictures from each visible step. A single
upright or square picture keeps its frame shape. Without any work,
both tabs show an empty message.

With `compare: true` and exactly two pictures, Work shows Before and
After in a frame matching a first picture's proportions. A native
slider shows how much of Before is visible. Arrow keys and sideways
drags move its divider. Vertical swipes scroll a page. Both pictures
keep their effects and appear side by side without scripts. A corner
button opens Before in our viewer, which can also show After.

A post with `steps` becomes a thread. Work shows its first step below
it, joined by a line between profile pictures. A **Show 2 more** link
counts remaining steps and appears only when any remain. A full
thread joins every step and shows that post's links last.
Studio treats a post and its visible step as one preview selection.
Each thread page has its own title, description, main address and share
picture. A back link returns to Work. All of this works without scripts.

One optional player fits between text and pictures. Its cover fills
its frame in full colour with a small Play control. Missing covers,
Spotify and SoundCloud use plain covers. Tap or press Enter to load
a player in place and move focus into its frame. A modified click or
Play without scripts follows its share link. Opening another player
restores a previous cover. Before Play, browsers fetch cover images
from this site.

Video uses 16:9, or 9:16 for YouTube Shorts up to 28 rem tall.
Spotify tracks and episodes use 152 px, and other Spotify players
use 352 px. SoundCloud tracks use 166 px, and sets use 450 px.

A picture opens from its thumbnail into a full screen viewer with
previous and next buttons at both sides, and a close button at its top
right. These buttons, sideways swipes, and left and right arrow keys
stay inside one project. A bar below names a previous and a next
project, and leads there. Upward and downward swipes or arrow keys do
too. A bar below each picture holds its title and text. This bar has
a fixed height and scrolls as needed, keeping controls in place.
Each whole picture keeps its shape on a page coloured layer.
Three nested boxes then slide against each other, which shows a
window that grows from its thumbnail. Only `transform` and `opacity`
change, and all canvases hold still meanwhile. This bar fades in as a
picture settles. Closing reverses this motion and focuses a thumbnail.
Our page keeps its scrollbar and position.

A closing picture aims at whichever part of its thumbnail shows
below our tabs. It fades out there while that thumbnail shows
through.

Our tab panel fills at least one screen below our tabs, keeping
them in place when a visitor switches to a shorter tab.

### End of page

Each tab ends with a short closing line, a contact button and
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

Colours follow a system preference until a visitor chooses `Dark Mode` or `Light Mode` in Settings. Each label names its destination, and Settings stores a visitor's choice. Light pages are white. Ink, paper and background read their colours from our CSS tokens.

Settings opens once its controls can respond. With motion active, our page cross-fades over 260 ms when a browser supports View Transitions. Settings labels swap in place. Colours change immediately when motion is paused, a browser lacks support, or a visitor uses an embedded preview.

### Motion

Lengths and easing curves are design tokens in `src/styles/motion.css`. Styles use them directly, and `src/lib/motion.ts` reads those same tokens. A background shader fades in once it has drawn.

Browsers run our viewer, tab and letter animation themselves through `playTogether` in `src/lib/motion.ts`. We use no animation library.

Shimmer and a background shader move for longer than five seconds, which [WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) allows only with a way to pause them. In Settings, `Disable Motion` and `Enable Motion` let a visitor stop or resume movement and store that choice. A reduced motion preference starts our page paused. While paused, Settings fades in place and its labels change instantly.

### Buttons

Follow and Say hi sit on a coloured base, sink when pressed and
fill with ink under a pointer. Each visit of a pointer rolls their
letters once. Every five seconds, their letters hop one after
another. A hop ends when a pointer arrives, when its button leaves
your screen or when movement is paused. Screen readers get each
label as one plain text.

Icons come in four styles: Pixelarticons, Lucide, Phosphor and Hugeicons. A page carries one style only. Simple Icons fills in site logos that Lucide lacks. Post links roll their letters over a dotted line. Icon buttons
show two corners, and Settings turns its dots into a cross while
its panel is open.

### Other pages

A page for wrong addresses and a privacy page share one plain column with a way home and Settings. Our privacy page names what a browser stores, Cloudflare, and GitHub when a profile uses it. Owners choose whether to link to it from Settings. A skip link leads keyboard users to content.

When posts have players, our privacy page says that a tap shares a
visitor's IP address with that service, which may set cookies.

### Content

Profile and post text live in JSON files under `content`. A schema checks each file during a build, and a bad file stops that build. Sveltia CMS edits these same files at `/admin/`.

A post needs at least one of a title, text, a player or a picture.
It may carry a date, up to 12 pictures, 6 links and 8 credits such
as a client or a role. A picture gets its description from a name or
a title when its file holds none.

`player` accepts one HTTPS share link from YouTube, Vimeo, Spotify or
SoundCloud. A build reports an error for an unsupported address.
Folder and static Studio builds fetch video covers at build time. A
failed cover fetch prints one warning and leaves a plain cover.

Each post can set `pinned` to `true`. Optional `role` and `result`
take up to 80 characters each after trimming spaces at both ends.

`contact` in a profile takes up to four email addresses, phone numbers with a country code, or links. Each gets a button in our footer, and an email address also gets a copy button. Without `contact`, this button opens a first link, and nothing shows without links.

A footer closes our page with a title, a line, a contact button and a picture. `footer` in a profile changes its words, layout and picture, or hides all of it. Every footer picture gets one box of 8 by 3, filled or with a whole picture inside. Banner, profile picture and footer picture can each have their own shader. `shape` in a look gives buttons, menus, profile pictures and post pictures one outline: notched, square or round. Focus rings follow it. A `shape` inside `buttons`, as older sites have it, still works. `buttons` changes colour of our main buttons. An accent button keeps a deep accent with light words in both themes.

Owners can edit `content/look.json` or open **Look** in Sveltia
CMS to choose fonts for headings, text and buttons, a background, starting motion and light or
dark colours. An empty field keeps its default. `background` takes an
image, an effect, a pixel size and a speed. Six moving shaders fill a
background without an image. An
image shows as it is, and a moving shader can cover it. Pictures, and a
background image, use one of four patterns: squares, dots, lines or grain. Without any
setting, soft noise moves there. An effect of `none` keeps a plain colour and
loads no shader. A visitor's
stored motion choice takes priority over reduced motion, which
takes priority over site settings.

Our Vite plugin reads default colours from `src/styles/theme.css`
and emits a stylesheet with selected fonts and token overrides.
Each theme requires at least 4.5:1 contrast for text and accent
against page colour. Derived soft text meets that same threshold.

### Live GitHub stars

A folder profile may name its owner's GitHub account in `github`.
A folder visitor's browser asks GitHub for up to 100 recently pushed
repositories. A hosted profile uses a verified GitHub login and reads
repositories from our server. Stars appear on posts that link a listed
repository. Posts show no stars if GitHub refuses, sends an unexpected
answer or leaves out a repository. Without `github`, our page contacts
nobody.

### GitHub tab

With a `github` name and `githubTab.shown: true`, a GitHub tab
appears beside Work and Media. It shows a public project count and
links to that account. Total stars appear when
GitHub returns fewer than 100 repositories. Use `githubTab.projects`
to list up to six repository names in display order. With an empty or
absent list, most stars come first, with latest push breaking ties.
Forks and archived repositories stay out of Projects.

When a calendar is available, Contributions shows a year's total and a
grid with seven rows and one column per week. Narrow panels show only
recent weeks. Screen readers get one image label with its total.

Live post stars and this tab share one repository load per account.
Opening this tab on a folder site also fetches a public project count.
Opening this tab fetches one page of up to 100 public events. It
shows at most 15 rows from 30 days, newest first, in same layout as
posts, with an icon for each kind. Releases get space first and link
to their release pages. Other rows group pushes, pull requests, issues
and comments by UTC day and repository, and link to that repository. Each
GitHub link leads to `https://github.com/`. If projects fail to load,
this tab shows a message and an account link. If activity fails to
load, its section shows a message and projects stay visible.

### Profile post count

`showPosts: true` shows a post count under a profile's bio. An absent
or false value hides this count. In studio, an owner can tap this count
in preview to open its switch in Facts.

### Templates

Our X interface is a template in `src/templates/x`. It receives one
validated `Site` value and reads nothing else about its owner. Page
title and description come from profile content. No shared code
imports a template, and templates stay independent of each other.

## Acceptance Criteria

### Another person uses our X template

- **WHEN** someone replaces our profile and work files.
- **THEN** a build succeeds, and its pages and scripts hold no name or handle from our own site.

### Visitor opens our page for a first visit

- **WHEN** a visitor opens our page with an empty shader cache.
- **THEN** pictures show their CSS tint while a shared ink program links.
- **AND** on browsers with parallel shader compilation, our page responds to input while ink and background programs link.
- **AND** this page creates at most two WebGL2 contexts. Visible pictures print once their program is ready, including when movement is paused.

### Visitor reads our timeline

- **WHEN** a visitor opens our home page.
- **THEN** they see each post in date order, newest first. Posts without a date come last.
- **AND** each title sits above its text, and each link names its action.
- **AND** each thread shows one step with a link if more steps remain.
- **AND** a post with four actions fits at 320 CSS pixels without horizontal scrolling.
- **AND** an accessibility scan reports no violations at 320 CSS pixels and on desktop.

### Visitor sees live GitHub stars

- **GIVEN** a profile names a GitHub account.
- **WHEN** GitHub answers with newer repository star counts.
- **THEN** posts linked to those repositories show those counts.
- **AND** stored stars stay when GitHub refuses.

### Visitor opens a picture

- **WHEN** a visitor opens a post picture.
- **THEN** a viewer shows that whole picture at its own shape, with
  its title, text, links and credits in a bar below it.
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
- **THEN** pictures and background hold still.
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
- **THEN** shimmer and background hold still, and stay still after a reload.
- **AND** activating `Enable Motion` in Settings resumes them.

### Owner writes a broken content file

- **WHEN** a post file has no post content or uses a link without HTTPS.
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
