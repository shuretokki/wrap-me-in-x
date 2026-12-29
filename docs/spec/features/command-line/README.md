---
format: https://specscore.md/feature-specification
status: Implementing
---

# Feature: Command line

> [SpecScore.**Studio**](https://specscore.studio): | [Explore](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/command-line?op=explore) | [Edit](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/command-line?op=edit) | [Ask question](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/command-line?op=ask) | [Request change](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/command-line?op=request-change) |
**Status:** Implementing
**Source Ideas:** —

## Summary

Create, check, preview and build a portfolio from its own folder.
Sign in from a terminal to read and edit a hosted draft.

## Problem

Authors need an app checkout to preview changes to their content.

## Behavior

- `new <dir>` writes starter content and pictures into an empty
  folder. It prompts for missing values when stdin is a terminal
  and both `--yes` and `--json` are absent. Otherwise missing
  names or handles produce errors naming `--name` or `--handle`.
  Set optional values with `--bio`, `--location` and `--url`.
- `validate <dir>` reports schema issues by file and field. For
  valid documents, report failed contrast checks, duplicate URLs,
  missing pictures, unreadable pictures and recorded sizes that
  differ from a file. JPEG and AVIF may swap width and height, because
  a camera can store a photo sideways.
- `dev <dir>` serves site pictures and reloads after content or
  look edits, including post additions and removals.
- `studio <dir>` opens our editor with that site's content.
- `build <dir>` validates before building. Output goes to
  `<dir>/build` or to a path given with `--out`.
- `publish <dir>` builds, then uploads to Cloudflare. `--origin`
  updates a live address, `--preview` uploads to a separate link,
  and `--dry-run` lists files for `--origin`. One of `--origin` and
  `--preview` is required.
- `login [--server <url>]` shows an eight-character code and a
  Studio address. Sign in at `/device` and approve or deny access.
  Codes last five minutes and requests are rate limited. Only our
  client ID can request a code.
- `show [--json]` reads your saved draft and its revision. It needs
  no site folder. Before a first Studio save, documents are `null`
  and revision is `0`.
- `set <field> <value>` checks `name`, `handle`, `bio` or `location`
  against our profile schema and sends a revision with each change.
  If Studio saves first, this command reports a conflict. An empty
  location clears it.
- `set cv <https-url>` links a hosted PDF. Empty values clear `cv`
  or `since`. Terminal access requires a fresh approval for editing,
  picture uploads and publication. Earlier approvals cannot gain access.
- `upload <file>` returns a private picture path and dimensions.
  `apply <file>` saves edited output from `show --json`, including
  profile links, projects, thread steps and media. Check ownership,
  document size and revision before writing. Saving leaves public pages intact.
- `release <address> <revision>` publishes only that saved revision.
  Reject stale revisions, revoked sessions and blocked publishers.
- `logout` revokes this terminal session before removing its local
  credential. Studio Account lists active sign-ins and confirms each
  revocation.
- A terminal session expires 30 days after approval and redemption.
  It can read and edit its own draft, upload, publish and revoke itself.
  Browser cookies cannot grant terminal access. A terminal credential
  is kept with owner-only access, keyed by Studio origin. Requests
  require HTTPS and refuse redirects. For local development, set
  `WRAP_CLI_ALLOW_LOOPBACK_HTTP=on` to allow HTTP on `localhost` or
  `127.0.0.1`. Each command checks this setting before using any
  saved credential for an HTTP origin.
- Each Cloudflare location limits terminal bearer checks to about 30 per
  minute per client address. Requests without a trusted address share a
  limit. Requests over this limit receive HTTP 429 before a database lookup.
- Vite reads content and look settings from `WRAP_SITE_DIR`.
  With no override, Vite uses this checkout's `content/` and
  `static/media/`. Invalid content still fails its build with
  an error that starts with `Invalid /content/`.
- Site pictures come from `static/media/`. Default tokens,
  fonts, icons and headers come from this checkout. Builds
  for this checkout include `admin/`. Another site gets it when
  `repository` in its `package.json` reads `github:owner/name`, and
  its editor then saves to that repository.
- Node 24 runs this tool, from a checkout or as an installed
  dependency of a site.
- With `--json`, stdout contains one result object with `ok` and
  `command`. When `dev` starts listening, its object includes
  `url`. Human messages go to stderr. Exit codes are 0 for
  success, 1 for failure, 2 for arguments and 3 for content.
- `skills/wrap-me-in-x/` is an agent skill for these commands and for
  site files. It ships inside our package, which keeps its text and
  this tool at one version. `references/content.md` is our only
  description of content fields, for people and agents. A unit test
  fails when it misses a field or choice, when an example in
  `SKILL.md` breaks our schemas, or when its commands differ from ours.

## Acceptance Criteria

### Author starts a site

- **WHEN** an author runs `new` with a name and handle.
- **THEN** their folder holds `content/` and `static/media/`.
- **AND** `validate` succeeds and built HTML shows their name.

### Author edits a running site

- **WHEN** an author changes look settings or adds or removes a
  post during `dev`.
- **THEN** their open preview refreshes with those changes.

### Author validates broken content

- **WHEN** site files contain independent validation problems.
- **THEN** `validate --json` includes each problem and exits 3.

### Agent builds a site

- **WHEN** someone asks an agent with our skill for a portfolio.
- **THEN** its files pass `validate`.
- **AND** no starter bio, location or sample post remains.

### Person edits a hosted draft from a terminal

- **WHEN** a signed-in person approves their terminal code.
- **THEN** `show` reads their draft and `set` changes a profile field.
- **AND** a newer Studio save, revocation or expiry prevents a write.

## Open Questions

None at this time.

---

This document follows <https://specscore.md/feature-specification>.
