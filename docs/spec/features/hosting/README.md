---
format: https://specscore.md/feature-specification
status: Implementing
---

# Feature: Hosting

> [SpecScore.**Studio**](https://specscore.studio): | [Explore](https://specscore.studio/app/github.com/shuretokki/wrap-me-in-x/spec/features/hosting?op=explore) | [Edit](https://specscore.studio/app/github.com/shuretokki/wrap-me-in-x/spec/features/hosting?op=edit) | [Ask question](https://specscore.studio/app/github.com/shuretokki/wrap-me-in-x/spec/features/hosting?op=ask) | [Request change](https://specscore.studio/app/github.com/shuretokki/wrap-me-in-x/spec/features/hosting?op=request-change) |
**Status:** Implementing
**Source Ideas:** —

## Summary

Cloudflare Workers serves our built site.

## Problem

Our site runs only on a developer's computer. Visitors cannot open it, and nobody can try a change on a real phone.

## Behavior

Wrangler uploads our prerendered files as static assets. No Worker code runs. `wrangler.jsonc` holds this setup.

`bun run deploy` builds and writes a sorted `build/release.json` without `_headers` or `release.json` in its file list. Our live address is its default. Set `PUBLISH_ORIGIN` to publish against another HTTPS address.

If our live site has a manifest, publish its listed files with any new hashed files from `_app/immutable/`. Keep our live HTML and manifest in this version. Both releases use `_headers` from this build.

Each hashed file in our new build must answer HTTP 200 on our live address for 45 seconds of continuous checks. After five minutes, stop with our old HTML still live if any asset has failed to meet this condition.

Next, upload our new build with previous hashed files. Its manifest lists only our new build. Check this version on its preview URL before switching traffic. If our live manifest returns 404, start with this release.

After switching, request our home page and its referenced hashed files repeatedly for 20 seconds. Report every path that missed a check.

`bun run deploy --dry-run` prints both file lists without uploading. `bun run deploy:preview` uploads a build with its own URL and leaves live traffic on its current version.

`static/_headers` sets response headers. Files with a hash in their name stay cached for a year. Other sites cannot frame our pages, and search engines skip `/admin/`.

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
