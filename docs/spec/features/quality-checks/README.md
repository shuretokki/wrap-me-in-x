---
format: https://specscore.md/feature-specification
status: Implementing
---

# Feature: Quality checks

> [SpecScore.**Studio**](https://specscore.studio): | [Explore](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/quality-checks?op=explore) | [Edit](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/quality-checks?op=edit) | [Ask question](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/quality-checks?op=ask) | [Request change](https://specscore.studio/app/github.com/shuretokki/portfolio/spec/features/quality-checks?op=request-change) |
**Status:** Implementing
**Source Ideas:** —

## Summary

Authors and CI check built pages, browser behavior, visual changes, transfer size, speed and dependency advisories with shared recipes.

## Problem

Source checks cannot measure shipped bytes or page speed. Generated markup can also differ from authored HTML.
Functional browser tests can pass even when rendering changes. Installed dependencies can also gain advisories between updates.

## Behavior

Unit tests restore network spies between files. Motion checks wait for each
page change. Viewer snapshots wait for the dialog content to render.

Type checks generate Cloudflare bindings and SvelteKit route types on a fresh checkout.

Pull requests and pushes to main run full checks on Linux and Windows.
Workflow lint, Markdown lint and the full history secret scan share one
Linux checkout and Nix installation. Each reports failures independently.
CI checks public links without starting local Storybook. Windows tests
issue listing in a fresh workspace when the checkout has no issue export.

After all checks pass on a push to `main`, CI deploys Studio from
that commit. Pull requests and manual check runs cannot deploy.
A newer push waits for an active rollout. A rerun of an older commit
must stop before uploading files. CI uploads versioned assets and a
release marker before switching traffic. It checks `/studio` for this
release after deployment. Forwarding and cleanup Workers stay separate.

Configure a `production` environment restricted to `main`. Set secrets
`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `WRAP_SETUP_NAME`,
`WRAP_DATABASE_ID`, `WRAP_APP_ORIGIN`, `WRAP_PAGES_ORIGIN` and
`WRAP_OWNER_GITHUB_ID`. Limit token access to this account, its Worker,
custom domain and release bucket. Keep sign-in secrets on Cloudflare.
This deployment preserves owner-only sign-in and disables indexing.

Set `MIGRATIONS_TREE` in that environment to output from
`git rev-parse HEAD:src/service/migrations` after confirming all
migrations have run. A mismatch blocks deployment. Apply migrations
separately after a database checkpoint. To recover from a failed smoke
check, roll back to a previous Worker version in Cloudflare.

Our browser job builds once for three audits. It runs phone and WebKit tests. Desktop Chromium tests run on a developer's computer, because hosted runners have no graphics card and our clouds overload them.
Browser tests and build audits run separately from `just check`, which can run without browsers or a production build.

- `just e2e` runs Playwright. Outside CI, Playwright builds before starting its preview server.
- `just audit-html` validates every built HTML page, including `/admin/`.
  Built pages use existing rules with a `void-style` exception for SvelteKit output.
- `just audit-bundle` checks Brotli size for client JavaScript, CSS and home HTML separately.
  Each group starts with a 1 MB placeholder limit.
- `just audit-perf` measures home three times each on desktop and mobile.
  Median accessibility and best practices scores below 0.95 fail. A median performance score below 0.70 warns.
  Lighthouse saves reports under `reports/lighthouse/`.
- `just audit-site` builds, starts a local server and runs a fixed list of SquirrelScan rules offline. Any warning or error fails. Rules for a linked privacy page and for pages without inner links stay out, because a portfolio is one page and links to no other page of its own. Its total score does not count.
  Run this audit on a folder build and a page published in a local
  sandbox. Check sitemap domain, response status, and
  indexing directives. We leave out
  `crawl/sitemap-coverage`, because it counts only web pages and
  reports each `about.txt` as missing. `pages.spec.ts` checks our
  exact sitemap list, and `service.spec.ts` checks hosted entries. Check unique titles, share images and addresses,
  JSON-LD, content signals, and AI crawler rules on both builds.
- `test/e2e/pages.spec.ts` and `test/unit/headers.test.ts` name each [Opquast](https://checklists.opquast.com/en/web-quality-assurance/) rule they check, under CC BY-SA 4.0. They cover a title, a language, a description, an icon, headings, a way home, a contact, a privacy page, a sitemap, a 404 page, zoom, caching and response headers.
- `docs/api/openapi.json` describes our API in OpenAPI 3.1. `just describe-api` writes it from schemas in `src/boundary/api-contract.ts`, which our server and studio share. A unit test fails when that file is out of date or misses a route. Sign-in routes stay out, because Better Auth owns them.
- `just lint-api` checks that file with Redocly, and `just check` includes it. `just compare-api` finds changes that break it since `origin/main`.
- `just audit-api` builds our service, signs up a throwaway local account and sends generated requests with Schemathesis for one minute. A fixed seed repeats each run. It never contacts a live address.
- `just audit-deps` runs `bun audit` against installed dependencies. Both `just check full` and CI's browser job run this recipe.
- Oxlint rejects blank JSDoc blocks, default values in `@param` tags, `@throws` tags without descriptions and missing `@yields` tags for generators.
- Script lint checks require package import names for paths that climb
  directories. Package import names include file extensions.
- Dependency Cruiser applies existing layer rules to resolved package
  imports.
- Renovate groups minor and patch updates and can merge them after required checks pass. Its weekly workflow needs an `APP_CLIENT_ID` variable and an `APP_PRIVATE_KEY` secret.
- On Linux, Playwright compares light and dark screenshots for home, one project post, open settings, Media and an open picture viewer. Comparisons use CI's two mobile projects because those projects have runner baselines. Font and canvas rendering vary across systems.
- Screenshot tests use reduced motion and wait for fonts and in-view canvases to finish rendering. Each comparison allows up to 1% differing pixels. Baseline filenames in `test/e2e/looks/` include project and platform. Playwright writes failed comparisons to `reports/playwright/`.
- Yamllint limits YAML lines to 72 characters. Exceptions cover generated and local files, `static/admin/config.yml`, action pins, and indivisible values.

### Svelte lint coverage

- Oxlint checks standalone TypeScript files.
- ESLint with `eslint-plugin-svelte` checks scripts and markup in `.svelte` files. Script blocks require `lang="ts"`, and style blocks use plain CSS.
- Stylelint checks CSS inside Svelte style blocks.
- html-validate skips `.svelte` source files and checks built HTML pages.

## Acceptance Criteria

### A check fails in CI

- **WHEN** a browser check fails after a successful build.
- **THEN** later checks still run and CI records each failure.
- **AND** CI retains any reports for seven days.

### A contributor checks a local build

- **WHEN** a contributor builds and invokes any audit recipe.
- **THEN** that recipe checks existing production files in `build/`.

### A contributor accepts an intended visual change

- **WHEN** a contributor reviews new images in CI's `browser-reports` artifact and confirms each intended change.
- **THEN** that contributor commits approved GitHub runner images under `test/e2e/looks/`. `just update-looks` regenerates those baselines when run in a matching Linux environment.

## Open Questions

None at this time.

---

*This document follows <https://specscore.md/feature-specification>.*
