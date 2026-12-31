---
format: https://specscore.md/feature-specification
status: Implementing
---

# Feature: Accounts

> [SpecScore.**Studio**](https://specscore.studio): | [Explore](https://specscore.studio/app/github.com/shuretokki/wrap-me-in-x/spec/features/accounts?op=explore) | [Edit](https://specscore.studio/app/github.com/shuretokki/wrap-me-in-x/spec/features/accounts?op=edit) | [Ask question](https://specscore.studio/app/github.com/shuretokki/wrap-me-in-x/spec/features/accounts?op=ask) | [Request change](https://specscore.studio/app/github.com/shuretokki/wrap-me-in-x/spec/features/accounts?op=request-change) |
**Status:** Implementing
**Source Ideas:** —

## Summary

People sign in, keep one site in their account, and publish it at their own address.

## Problem

Drafts live in one browser, and nobody else can see them.

## Behavior

Our account service and its daily cleanup job run as separate
Cloudflare Workers. A third one gives people's pages their own address
and forwards each request. Both use one database (D1) and one file store (R2).
They run on one computer for now.

- **Studio first:** anybody can edit without an account. Publishing asks a person to sign in with GitHub, and their draft stays.
- **GitHub:** saving and publishing keep GitHub settings only when a profile login matches its owner's verified login. Our server reads and stores a calendar with that account and reuses it for six hours. If GitHub fails, our server can serve an older calendar for that connection.
- **Saving:** a change is saved three seconds after a last edit, and before signing out. Each save carries a revision. A window that is behind gets a message instead of replacing newer work. A window that still shows another account is refused.
- **Drafts in a browser:** each account has its own, and a guest never
  sees one. When a browser and an account hold different drafts,
  choose **From your account** or **From this browser**, then press
  **Keep this draft**. Closing this sheet keeps both drafts. Nobody can
  edit before their saved site has loaded.
- **Pictures:** a browser makes them small and uploads each one. Our server reads their content, takes WebP, PNG and JPEG up to 5 MB, and keeps up to 100 MB for one account. A site can only use pictures of its owner.
- **Private pictures:** our studio address sends a picture only to its owner, and browsers keep no copy. Our address for people's pages sends a picture only while a live page shows it. Publishing changes page and pictures in one step.
- **Picture retention:** daily cleanup starts a seven-day wait when
  neither a saved draft nor a live page uses an upload. A new upload of
  those bytes or a saved reference cancels that wait. Existing uploads
  get a full wait. After seven days, cleanup checks again before
  freeing space and removing files. Unsaved edits in a browser cannot
  protect an upload. Each new copy after expiry gets a fresh address.
- **Picture caching:** both hosts send uploaded pictures with
  `private, no-store`. A visitor may still have an earlier copy.
- **Video covers** use `/cover/youtube-<id>.jpg` or
  `/cover/vimeo-<id>.jpg` on Studio and Pages. An unlisted Vimeo name
  adds `-<hash>` before `.jpg`. Our server tries YouTube's
  `maxresdefault.jpg`, then `hqdefault.jpg` after a 404. Vimeo oEmbed
  supplies a cover URL on `i.vimeocdn.com`. Our server accepts JPEG,
  PNG and WebP up to 5 MB with a five-second fetch deadline. A valid
  cover stays in cache for up to one hour without a D1 or R2 write.
  Missing covers and unsupported names return 404.
- **Addresses:** 3 to 30 letters, digits and single hyphens. Names that
  our own pages need are reserved. Two people can never hold one
  address. **Change address** in Studio's **Address** screen publishes
  your latest draft at a new address and retires your old link.
- **Publishing:** our server checks a saved draft again, draws its page once, and stores this result. Later edits stay private until somebody publishes again. Address and page change together in one last step, and a failure before it leaves an earlier page in place. Hidden words stay out of a published page.
- **Releases:** a stored page names scripts, styles and fonts of one release. Each release has its own folder. We upload these files into our file store before a deploy. Without that, its first publishing copies them, which fails on a free Cloudflare plan. A page asks our server for them once a newer release has replaced them.
- **Threads:** a thread lives below its owner's address, at words from its title and a key of up to 8 letters and digits. Only that key is read. A shared link therefore survives a new title.
- **Taking down:** Studio and `/home` ask first and focus **Keep it
  online**. Once confirmed, a page, its threads and its pictures
  disappear at once. A browser that already loaded a picture can keep
  it. Its draft and address stay.
- **Start page:** signing in opens `/home` for people who have an
  address. They can check their page, share it, publish waiting changes,
  take it offline or manage their account. A live page leads with its
  7-day visit count and shows its 30-day count below. Both use UTC
  days and include today and visits by owners. With zero visits, this
  page suggests sharing its link. When counts cannot load or a page is
  offline, its address takes their place. A live address opens a new
  tab. On wide screens, visits sit left of actions. **Account** opens
  from a picture button on phones or a row on wide screens. **Back**
  returns focus to that control. Guests and people without an address
  go to `/studio`. A draft load failure shows **Try again** on `/home`.
- **Reports:** adding `/report` to a person's address leads to a
  public form on Studio with that address filled in. Portfolios carry
  no report link. Our privacy page explains this. Visitors describe a concern and confirm its accuracy.
  Name and email are optional for reports of sexual abuse of children.
  Each address can have 20 open reports. Our setup accepts at most
  200 new reports in 24 hours. Daily cleanup deletes closed reports
  after 180 days.
- **Review:** our setup owner reviews reports at `/admin`, apart from
  Studio. Everybody else gets a 404 there. Account in Studio links to
  it for this owner only. This owner can dismiss a report, take down its
  original account's page, or block that account from publishing.
  Each decision and each unblock asks for confirmation first.
  Taking a page down gives its owner a reason. A successful publish
  clears that notice. Blocks survive account deletion and prevent
  publishing until our setup owner lifts them.
- **Deleting an account:** a person can permanently delete their
  account after a recent sign-in. Their site, threads, summary, pictures
  and visit counts disappear. Their address stays reserved for 30 days.
  Deletion has no undo. Cloudflare keeps database history for 7 days
  on free plans or 30 days on paid plans. Nobody can turn this off.
- **Daily cleanup:** at 03:17 UTC, a scheduled Worker removes expired
  sign-ins, verification records and address holds. It removes request
  counts one day after their last request. It removes visit counts
  outside our latest 30 UTC days. It also removes page files
  outside each site's published release and pictures without a database
  record once those files are more than a day old. This gives ongoing
  uploads and publications time to save their records. Each step runs
  even if an earlier step fails. A failed lookup blocks deletion for
  its batch. Logs record deletion and failure counts only.
- **Visitors:** people's pages live at another address than our studio. That address reads no sign-in cookies and offers no account requests.
- **Joining:** everybody with a GitHub account that is at least 30 days
  old can join. Our server admits about 50 new people in any 24 hours.
  Both rules slow down automated sign-ups. They do not affect people who
  already have an account.
- **Failed sign-in:** a cancelled, refused or broken sign-in ends at
  `/sign-in`, which says why and leads back to our studio.
- **Test version:** setting `WRAP_TEST_VERSION=on` limits sign-in to
  our setup owner's GitHub account. Every response asks search engines
  to stay away. `WRAP_INDEX_PAGES=on` lifts that for published pages
  alone. A test version may omit its public contact.
- **Tests:** a `sandbox` build adds sign-in with a password. Other builds leave it out.

## Acceptance Criteria

### Person publishes

- **WHEN** a signed-in person chooses a free address and publishes.
- **THEN** everybody sees their page there, with their pictures, fonts
  and colours. Studio's publish sheet shows their address and offers
  **View**, **Copy**, and **Share** where supported.

### Person publishes waiting changes from their start page

- **WHEN** a person with a live page and saved changes opens `/home`
  and selects Publish changes.
- **THEN** visitors see those changes at their existing address, and
  Publish changes disappears from `/home`.

### Somebody publishes a picture more than once

- **WHEN** a post and a reply share a picture and its owner edits either one.
- **THEN** visitors keep access until publication removes its last use.
  A fresh request then returns 404. Saving a draft alone leaves public
  access unchanged. Browser checks cover this sequence in CI.

### Somebody opens a picture of a draft

- **WHEN** anybody but its owner opens a picture that no live page
  shows.
- **THEN** they get a 404 answer, on both of our addresses.

### Person tries to use another account

- **WHEN** somebody sends a picture, an address or a request that belongs to another person or another site.
- **THEN** our server refuses it, and that other site stays as it was.

### Our server gets a new release

- **WHEN** somebody opens a page from before that release.
- **THEN** it looks and works as before.

### Person edits in two windows

- **WHEN** an older window saves after a newer one.
- **THEN** its save is refused with a message.

### Somebody joins with a new GitHub account

- **WHEN** a GitHub account is younger than 30 days.
- **THEN** no account is created, and this person reads why.

### Stranger signs in to a test version

- **WHEN** somebody other than its named person signs in with GitHub.
- **THEN** no account is created, and they read that this is a test
  version.

### Person deletes their account

- **WHEN** a person with a recent sign-in confirms account deletion
  from a window that shows their account.
- **THEN** their session ends, their site and files disappear, and
  nobody can publish at their address for 30 days. Other accounts and
  their sites stay available.

### Visitor reports a hosted page

- **WHEN** a visitor submits a valid report about a live page.
- **THEN** Studio confirms receipt. A full queue asks them to try
  again tomorrow. Our setup owner can see open reports oldest first.

### Setup owner acts on a report

- **WHEN** our setup owner takes down a page or blocks an account.
- **THEN** that account's page goes offline and Studio shows its
  owner a reason. A blocked person can still sign in, edit, download
  and delete their account. They can publish again after an unblock.

## Open Questions

- Which domain holds people's pages?

---

This document follows the <https://specscore.md/feature-specification>
