---
format: https://specscore.md/feature-specification
status: Implementing
---

# Feature: Hosting

> [SpecScore.**Studio**](https://specscore.studio): | [Explore](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/hosting?op=explore) | [Edit](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/hosting?op=edit) | [Ask question](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/hosting?op=ask) | [Request change](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/hosting?op=request-change) |
**Status:** Implementing
**Source Ideas:** —

## Summary

Cloudflare Workers serves our built site.

## Problem

Our site runs only on a developer's computer. Visitors cannot open it, and nobody can try a change on a real phone.

## Behavior

Wrangler uploads our prerendered files as static assets. No Worker code runs. `wrangler.jsonc` in a site folder holds this setup.

`wrap-me-in-x publish <dir> --origin <url>` builds and writes a sorted `build/release.json` without `_headers` or `release.json` in its file list. `--origin` names our live HTTPS address.

If our live site has a manifest, publish its listed files with any new hashed files from `_app/immutable/`. Keep our live HTML and manifest in this version. Both releases use `_headers` from this build.

Each hashed file in our new build must answer HTTP 200 on our live address for 45 seconds of continuous checks. After five minutes, stop with our old HTML still live if any asset has failed to meet this condition.

Next, upload our new build with previous hashed files. Its manifest lists only our new build. Check this version on its preview URL before switching traffic. If our live manifest returns 404, start with this release.

After switching, request our home page and its referenced hashed files repeatedly for 20 seconds. Report every path that missed a check.

`--dry-run` prints both file lists without uploading. `--preview <name>` uploads a build with its own URL and leaves live traffic on its current version.

Every build holds a page for wrong addresses, a privacy page, `robots.txt`, `llms.txt`, `sitemap.xml` and `about.txt`. `robots.txt` asks AI companies to train only on `about.txt`, which holds a name, a bio and a page address. `--origin` puts full addresses into our sitemap, main address tags and share previews. `not_found_handling` in `wrangler.jsonc` makes Cloudflare answer 404 with our page. After publishing, a wrong address is tried once, and a hint appears when no page of ours comes back.

Each page carries a content security policy with fingerprints of its scripts. It allows our own files and GitHub's API.

Product, Pages and Studio share a missing-page layout. A mint field
fades to black in 4 px dots above a white heading and one main action.
Each page works with scripts off, fits a 320 px screen and keeps its
dots above its text in portrait and landscape. Assistive technology
skips those dots.

Pages returns HTTP 404 for missing, removed and offline pages. Document
requests use `Sec-Fetch-Dest: document` or accept `text/html`. They see
“Nobody is here.” and “This address has no page.” “Make your page” opens
Studio. Other requests receive plain text. Missing responses use
`no-store` and `noindex`. An HTML response loads one stylesheet
and its font from Pages and blocks scripts and framing.

A name on our Studio address leads to its page on Pages. Other unknown
Studio routes return HTTP 404 with “Nothing in here.” and
“This address is empty. It may have moved.” “Go home” opens `/`.
Studio server errors show “Something broke on our side.” and offer
“Try again” to reload that address. Studio's `/` shows our product page
to everybody, signed in or not, without reading a session. Its
`robots.txt` and `sitemap.xml` cover `/` and `/privacy`. Pages keeps its
own files for people's pages.

A folder build writes `github.json` when its GitHub tab is enabled and
GitHub answers a request with `GITHUB_TOKEN`. Hosted pages serve
`/{address}/github.json` only for an enabled, published GitHub tab. This
route reads its owner's calendar and allows public caches for one hour.

Hosted profiles and threads count successful HTML opens. Our server
skips prefetches, known bots, requests without browser details and
navigation from a page at that same address. A background write records
only a site, a UTC date and a daily total in D1. Counting uses no cookies,
scripts, IP addresses or visitor IDs. A failed write leaves a page
available.

`static/_headers` sets response headers. Browsers use HTTPS only for a year after one visit, and keep pictures for an hour, because a new picture can use an old name. Files with a hash in their name stay cached for a year. Other sites cannot frame our pages, and search engines skip `/admin/`.

## Acceptance Criteria

### Visitor opens our site

- **WHEN** a visitor opens our public address.
- **THEN** our home page loads over HTTPS.

### Owner previews a branch

- **WHEN** an owner runs our preview command.
- **THEN** they get a separate link to that build.
- **AND** our live site keeps its current version.

### Owner publishes new pages

- **WHEN** our live site has a release manifest and an owner publishes a build.
- **THEN** our current HTML stays live while new hashed files propagate.
- **AND** our next version serves both generations of hashed files when new HTML goes live.

## Open Questions

- Which custom domain should point here?
- Should each merge to `main` publish by itself? That needs a Cloudflare token stored in GitHub.

---

This document follows the <https://specscore.md/feature-specification>
