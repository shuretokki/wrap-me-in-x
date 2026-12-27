---
format: https://specscore.md/feature-specification
status: Implementing
---

# Feature: Studio

> [SpecScore.**Studio**](https://specscore.studio): | [Explore](https://specscore.studio/app/github.com/shuretokki/wrap-me-in-x/spec/features/studio?op=explore) | [Edit](https://specscore.studio/app/github.com/shuretokki/wrap-me-in-x/spec/features/studio?op=edit) | [Ask question](https://specscore.studio/app/github.com/shuretokki/wrap-me-in-x/spec/features/studio?op=ask) | [Request change](https://specscore.studio/app/github.com/shuretokki/wrap-me-in-x/spec/features/studio?op=request-change) |
**Status:** Implementing
**Source Ideas:** —

## Summary

People change their page beside a live preview, on a phone or a computer.

## Problem

Changing a page means editing JSON files. Most people cannot do that, and phones make it harder.

## Behavior

`wrap-me-in-x studio <dir>` opens our studio with a site's content. Built sites never include it.

- **Preview:** a frame shows a real page. Clicking a name, picture, bio or post opens its settings. A dashed frame marks this piece. `Use as a visitor` lets that page act as usual, and links open in a new tab. Our theme button and that page's own one stay in step.
- **Settings:** a page fills our studio, with a bar for Profile, Work, Look and Site at its bottom. A tab opens a card with a list of rows, each with an icon or a small sample, a name and its current value. A row opens its section, and Work has a post in between. Back goes up one level and then closes this card, with our button and with a browser's own. Escape, Close and a second press on an open tab's list close it too. Focus moves into each level and returns to its row. A page keeps clear of our card, and a chosen piece scrolls into view. Settings scroll inside their card, and no control changes size or place while it is active.
- **Drafts:** each change saves in this browser at once. Undo and redo cover 100 steps, and quick changes to one field count as one step.
- **Checks:** a bio takes 160 characters, with a count. A field explains what is wrong and how to fix it. A button counts all problems, lists them in plain words, and leads to each field. A preview keeps its last working state until each problem is gone.
- **Pictures:** a chosen or dropped picture can move and zoom inside its frame. Dragging a picture with a mouse, a held finger or a keyboard changes its order, and a chosen picture shows a remove button. Posts move by a handle on their row, which leaves that row free for scrolling. Removing a post asks first. A post needs no date. A date can be a year, a month or a day, and stays on one line. Its calendar shows a chosen date with buttons to remove it or finish, and rises from below on phones. A post picture stays whole or gets a wide, square or tall shape.
- **Player:** open a post in **Work**, then **Media**, and paste one share
  address under **Video or sound**.
  Studio names its service or points to a problem with its address.
  Turn on **Use as a visitor** to play it in preview.
- **Own style:** our studio uses Inter, round shapes and Hugeicons. People's pages keep their own look, and nothing here changes them. `just icons` collects studio icons listed in `tools/icons/studio.json`.
- **Look:** six colour sets have plain names, and fonts show their own names. One choice sets a pair for headings and text, and custom fonts can differ. A colour comes from a picker that works with a finger, a mouse, arrow keys or a typed value. Colours of your own warn when text gets hard to read. Shaders for a background and for pictures have plain names too. One choice changes every icon of a page, and one shape covers buttons, menus and pictures.
- **Footer:** an owner writes both lines, picks a layout, a picture or none, or hides this part.
- **Button:** an owner changes text and link of a main button, or hides it. Without its own link it opens a first link, and without any it stays away.
- **Contact:** an owner adds up to four email addresses, WhatsApp numbers or links, each in a fitting field. A phone number has a list of country codes. Lists filter while somebody types, and menus and lists work with a keyboard alone. A place is a city and a country. Addresses gain `https://` by themselves.
- **Facts:** an owner can turn on **Show number of posts** to show a
  count below their bio.
- **Theme:** our studio is black in every colour scheme, with our hollow W in its top bar. A preview keeps its own colours.
- **Phones:** every control is at least 44 px high, counting a field together with its label, and typing never zooms a page.

### Design system

Studio and service actions share five button kinds.

| Kind | Use | Face and text |
| --- | --- | --- |
| Main | Primary action | White `#fff` with black `#000` |
| Normal | Everyday action | Raised `#222222` with white |
| Danger | Enter a destructive flow | Raised with problem `#ff9592` |
| Final | Confirm a destructive action | Problem with black |
| Quiet | Low-emphasis action | Transparent with soft `#b4b4b4` |

Text buttons fill their whole 44 px target. A slim button paints 36 px
of it, for our toolbar and message lines only. `ButtonGroup` keeps 8 px
between buttons that belong together. Icon buttons have a 44 px round target and an accessible name. Hover
uses `#2a2a2a` and press uses `#313131` on dark controls. Light faces
darken on hover and press. Edge is `#7b7b7b`, line is `#3a3a3a`, focus
fill is `#313131`, and focus rings use accent `#9eb1ff`.
Off buttons stay focusable at 35% opacity. Busy buttons show a spinner.
Both block activation. Reduced motion removes scaling and spinning.
Stylelint rejects legacy capsule selectors and fill declarations in
Studio and service styles.

Studio uses seven text roles. Count is 4.5 rem, display is 2.375 rem,
heading is 1.5 rem, title is 1.25 rem, and body is 1 rem. Label and
note are 0.875 rem. Labels use weight 600.

- Give each active screen at most one main action. With settings open,
  Studio's toolbar Publish button uses normal emphasis.
- Shared fields use a raised surface, an edge at rest, and a white
  focus line. Invalid fields show a problem line and a message below.
- Confirmations say what changes, name their final action, and focus
  their quiet button first. Closing returns focus to their opener.
- Messages announce problems as alerts and progress as status. Offer
  **Try again** when an operation can run again. Empty states distinguish
  missing content from a search without matches. Status dots include text.

Run `bun run storybook` and open **Studio system** to see these parts.
`just build-storybook` builds this library. Standard checks require a
story for each part listed in `test/unit/studio-stories.test.ts`.

### Add posts

In **Work**, open **Add** and choose **Project**, **Note** or **Before
and after**. A project starts with example words and one empty picture.
A note starts with an empty text field, which receives focus on a fine
pointer. A comparison starts with two empty pictures and **Before and
after** on. This switch appears in **Media** when a post has exactly
two pictures. Picture order sets which one is Before.

An empty post shows a problem on **Title** until it has a title, text,
a picture or a player. Its last working preview stays visible.

### Pinned posts

Open a post in Work and use **Pin to top** to move it above ordinary
posts in your preview. You can pin up to four posts. At this limit,
Studio disables this switch for unpinned posts and shows a hint.
Pinning keeps your saved post order. Clicking a pinned post in your
preview opens its own fields.

**My role** and **Result** sit in a post's **Details**, beside its
credits. Each takes up to 80 characters. Problems leads to any field
that needs a fix.

### Site

**Address** shows a page's address in large type and marks it **Live**
or **Offline**. A live page has **View**, **Copy** and, in browsers
that support it, **Share**. **Take page offline** asks for a second
press. **Change address** opens a sheet and publishes waiting edits
at your new address. Your old link stops working. An offline page
can publish again at its existing address.

**Account** shows who is signed in
and offers **Download my site**, **Sign out**, and **Delete account**.
Download saves pending edits first and gives you a ZIP with content
and pictures in our CLI's site folder layout.

Deletion offers a download first. Confirm with your address or `delete`
if you have none. A sign-in older than one day asks you to sign in again.
Deletion stops new saves, removes your draft from this browser and
keeps your address unavailable for 30 days. After confirmation, return
to Studio as a guest. **Privacy** opens our hosted privacy page before
or after sign-in. A folder studio shows **Connections** alone.

**Connections** opens GitHub settings directly. A guest chooses
**Connect GitHub** to sign in. A signed-in owner with a verified login
chooses **Connect GitHub** to enable their tab.
A folder studio uses its profile file to identify its owner's login.
**GitHub tab** controls whether visitors see this tab. **Disconnect**
asks for a second press, removes GitHub settings in one undo step and
keeps posts. **Projects on your tab** opens a sheet. Pick up to six
repositories in display order, or clear all picks to show most stars.
Choosing Connections opens this tab in your preview when enabled. Clicking
this tab or its content in an editable preview opens GitHub settings.

**Add projects as posts** opens a sheet. Check repositories and add
them as new posts at top of Work. Each post uses its repository
name, description and creation month, plus an HTTPS home page when
available and a repository link. A language appears under Tools.
Repositories already linked from Work show **Added**. One undo
step removes all posts from an import.

Studio loads up to 100 recently pushed repositories when either sheet
opens. A full page shows a note about this limit.

In Look, use Page to choose **Name** or **Tabs only** for a top
bar.

### Publishing

**Publish** in our top bar opens a sheet. Guests sign in with GitHub.
On a first publish, choose an address. When your page is live, publish
waiting edits at its current address. When your page is offline, publish
again. A successful publish shows your address with **View**, **Copy**
and **Share** where supported. A refused address becomes editable and
its field says why. One action runs at a time.

Sheets open along a phone's bottom edge and center on wide screens. Their
titles stay visible when content scrolls. Close, Escape or a press
outside returns focus to whichever control opened a sheet. When an
action locks a sheet, wait for it to finish. Each row in a problem
sheet takes you to its field. Visitors keep seeing your last published
page.

Publishing from an account works when you run our service on your
computer. See our [setup for accounts on one computer][setup].

[setup]: ../../../../.github/CONTRIBUTING.md#accounts-on-one-computer

## Acceptance Criteria

### Person edits what they see

- **WHEN** somebody clicks a bio in our preview and types.
- **THEN** that page changes with each letter, and a reload brings this draft back.

### Person makes a mistake

- **WHEN** a required field is empty or a link is broken.
- **THEN** its field says what to do, and our preview keeps its last working page.

### Person uses a phone

- **WHEN** somebody scrolls anywhere in our settings.
- **THEN** our card and bar keep their height and place.

---

This document follows the <https://specscore.md/feature-specification>
