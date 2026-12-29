# Contributing to portfolio

## Proposing a change

Run `just check` from the project root after [setting up the tools](#tools).

1. [Fork](https://docs.github.com/en/get-started/quickstart/fork-a-repo) the repository and clone your fork.
2. Create a branch from the default branch. Name it after the change, for example `fix/broken-link`.
3. Make one logical change per commit. Run the checks before pushing your branch.
4. Open a pull request, fill in the template, and link the issue it closes.

| Task | Edit |
| --- | --- |
| Change application code | Source files, for example under `src/` |
| Add or update tests | The project's test directory, for example `test/` or `tests/` |
| Add a recipe | `justfile`, or `.config/just/pm.just` for management recipes |
| Add a tool or package | `nix/packages.nix` and `.config/mise.toml` |
| Change a check | `justfile` and `.github/workflows/checks.yml` |
| Change a spec | `docs/spec/` |

Edit the source files for generated output. Update lockfiles through their tools.
Keep generated build output, local files and secrets out of commits.

By taking part, you agree to follow the [code of conduct](./CODE_OF_CONDUCT.md).
Report a security problem as described in the [security policy](./SECURITY.md), not in a public issue.

## Reporting a problem or an idea

1. Search the existing issues first.
2. Open a new issue and pick the form that fits: bug report, feature request or documentation request.
3. Fill in each field. Maintainers can act faster on a report that has steps to reproduce.

## Commit messages and pull request titles

Use [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`.
Write the summary in the imperative, in lower case, in 72 characters or fewer.
Mark a breaking change with `!`, for example `feat!: drop the old option`.

## Review

Maintainers review in the pull request thread.
Push follow-up commits to the same branch. Do not open a second pull request for the same change.
A pull request merges as one squashed commit once the required checks pass.

## Working on the project

### Tools

Without Nix, use the project's mise pins when available. Otherwise, install the tools listed in `nix/packages.nix`.
Run `just check` with the tools on `PATH`.
Native Windows requires PowerShell 7 to run Just recipes.
Install the pinned tools with `mise install` and run recipes through `mise exec -- just`.
Run `mise exec -- just check` from PowerShell.
Git hooks load the pinned tools through mise when it is on `PATH`. Otherwise, they use `prek` directly, including from a Nix shell.

With Nix, enter `nix develop` and run `just check` there.
If you use nix-direnv, run `direnv allow` once to enter the shell automatically.

### Windows

- To install PowerShell 7 system-wide, run `winget install Microsoft.PowerShell`.
- Run `mise exec -- just drift` to compare installed tools with the pins. Major or minor version mismatches fail. Patch mismatches warn.
- Command recipes use PowerShell on Windows and Bash elsewhere.
- Keep `.gitattributes` in place. It sets LF for text by default and CRLF for `.bat`, `.cmd` and `.ps1` checkouts.
- `just` on PowerShell cannot use `set positional-arguments`.
- `mise` npm tools need mise 2026.11.3 or newer.

### Optional frontend tooling

Add these tools as your TypeScript or Nuxt app needs them. Check each tool's version requirements first.

#### Choose Stylelint rules and parsers

- For embedded styles, use `stylelint-config-html` 2.0.0 with `postcss-html`. In a strict-styles render, keep `stylelint-config-standard` first in `extends`, then append `stylelint-config-html/html` and `stylelint-config-html/vue` in place of your local HTML/Vue `customSyntax` override. Keep your Vue `:deep`, `:global` and `:slotted` exceptions in `selector-pseudo-class-no-unknown`. If you lint Svelte, add `stylelint-config-html/svelte`, retain or add a Svelte-only `:global` exception, and pass `.svelte` files directly to Stylelint. See [parser mappings](https://github.com/ota-meshi/stylelint-config-html/tree/v2.0.0), [Vue selectors](https://vuejs.org/api/sfc-css-features.html) and [Svelte global styles](https://svelte.dev/docs/svelte/global-styles).
- Choose Strict Value for a simple policy on named properties. With `stylelint-declaration-strict-value` 1.13.0 in `plugins`, set `"scale-unlimited/declaration-strict-value": ["color", { "ignoreFunctions": false, "ignoreValues": ["currentcolor"] }]` in `rules`. This accepts `var(--color-text)` and `currentcolor` and flags a raw hex color. Use this as an alternative to overlapping value rules. Keep Scaffolder's strict styles if you need token-file boundaries or a spacing scale. See [Strict Value options](https://github.com/AndyOGo/stylelint-declaration-strict-value/tree/v1.13.0).
- Choose Recess Order if your team wants grouped CSS property ordering. Add `stylelint-order` 9.0.0 and extend `stylelint-config-recess-order` 7.10.2. This enables `order/properties-order`. Use one preset for property order to keep autofixes consistent. See [Recess Order configuration](https://github.com/stormwarning/stylelint-config-recess-order/tree/v7.10.2).

Check a representative file of each type with Stylelint 18.2.0. Run `bunx --no-install stylelint app/components/Button.vue --print-config` with an existing file to inspect its resolved parser and rules, then lint that file with and without a known violation. See [Stylelint CLI options](https://github.com/stylelint/stylelint/blob/18.2.0/docs/user-guide/cli.md#print-config).

#### Compose component classes

- Use Tailwind Merge when caller classes need to override Tailwind defaults. With `twMerge` imported from `tailwind-merge` 3.7.3, `twMerge('w-full', 'w-fit')` returns `w-fit`. Match your release to your Tailwind version. See [Tailwind Merge compatibility](https://github.com/dcastil/tailwind-merge/tree/v3.7.3).
- Use Tailwind Variants 4.1.0 for named variants and slots, such as a button with separate classes for its icon and label.
  Import `tv` from `tailwind-variants` for built-in conflict resolution.
  Import `tv` from `tailwind-variants/lite` to join classes without a built-in merger.
  If you already use Tailwind Merge, import `createTV` from that same lite entry and pass `{ twMerge }` with your existing `twMerge` function.
  See [Tailwind Variants builds](https://github.com/heroui-inc/tailwind-variants/tree/v4.1.0) and [lite configuration](https://www.tailwind-variants.org/docs/configuration#lite-build).
- Use CVA (`class-variance-authority` 0.7.1) for typed variants and compound variants with any class naming scheme. CVA joins classes. If callers can override conflicting Tailwind classes, pass its result through your chosen merger. See [CVA variants](https://cva.style/docs/getting-started/variants) and [CVA 0.7.1 source](https://github.com/joe-bell/cva/blob/v0.7.1/packages/class-variance-authority/src/index.ts).

When you use Better Tailwind CSS for source checks, point `entryPoint` at your Tailwind stylesheet and lint a representative component. Keep utility names complete in variant maps. See [Better Tailwind CSS utility support](https://github.com/schoero/eslint-plugin-better-tailwindcss#utilities) and [Tailwind source detection](https://tailwindcss.com/docs/detecting-classes-in-source-files).

#### Share design tokens

Keep one reviewed token source in Git and agree on names and aliases with designers. Put a token such as `{"space-small": {"$type": "dimension", "$value": {"value": 8, "unit": "px"}}}` in a `.tokens.json` file. Map it to `--space-small: 8px` in your app and reference it with `var(--space-small)`. With strict styles enabled, use your configured `theme.css` and put literal spacing values in `density.css`. Review JSON and CSS changes together until your project adds its own transform. See [DTCG Format Module 2025.10](https://www.designtokens.org/TR/2025.10/format/).

- Use Tokens Studio's local document storage for one Figma file or offline work. Local edits stay with that Figma file. Figma limits each shared plugin-data entry to 100 kB. Tokens Studio compresses and chunks larger projects. See [local document storage](https://docs.tokens.studio/token-storage/local/) and [Figma data limits](https://docs.tokens.studio/token-storage/local/figma-data-limit).
- For shared Git storage, choose an existing repository, branch and JSON path in Tokens Studio. Push and pull token files explicitly. Single-file GitHub sync works on a free plan. Multi-file sync and branch switching in plugin settings require paid features. Use a repository-scoped GitHub personal access token with Contents read access for pulls and read/write for pushes. Enter it in plugin settings and keep it out of token JSON and Git. See [GitHub sync setup](https://docs.tokens.studio/token-storage/remote/sync-git-github).
- Select DTCG format in Tokens Studio if your tools support it. Check one token of each type you use through export, import and your CSS conversion before migrating a shared file. Tokens Studio documents gaps in supported DTCG types and values. See [token format settings](https://docs.tokens.studio/manage-settings/token-format).

#### Measure CSS before removing selectors

- Use CSS Stats for measurements such as selector count, specificity and gzip size. [CSS Stats metrics](https://github.com/cssstats/cssstats/tree/master/packages/cssstats)
- Use Project Wallace CSS Code Quality for findings by check, such as empty rules or unusually high specificity. With `calculate` from `@projectwallace/css-code-quality`, `calculate('test-empty {} test { color: green; }').performance.violations` includes `EmptyRules`. Review specificity findings for unnecessary qualifiers such as `button.button` when `.button` matches your intent. Wallace applies thresholds across a stylesheet, and a finding needs review before changing selector behavior. [Project Wallace checks](https://github.com/projectwallace/css-code-quality#metrics) · [Upstream fixture](https://github.com/projectwallace/css-code-quality/blob/v4.0.0/src/performance.test.ts)
- For a budget, set a maximum compressed size for a production CSS asset and fail a check above that limit, for example with Size Limit's `@size-limit/file`. Compare equivalent assets with matching compression across builds. [Size Limit configuration](https://github.com/ai/size-limit#config)

Opt in to PurgeCSS if a production stylesheet still ships enough unused CSS to justify a separate pass. Start with one legacy or vendor stylesheet and scan every template and script that uses it. Put complete names in a lookup such as `['badge-success', 'badge-error']`. Safelist those names if a CMS or script supplies them outside scanned files. Inspect rejected selectors, exercise dynamic states on a production build and compare compressed bytes before keeping that pass. See [PurgeCSS configuration](https://purgecss.com/configuration.html).

#### Review visual changes

- Use Playwright Test's native screenshots when you already run browser tests. For example, with `expect` from `@playwright/test` 1.65.2, run `await expect(page).toHaveScreenshot('settings.png')` after opening a stable settings page in a test. Review baseline changes and compare with matching browser versions, operating systems and fonts. Screenshots and diffs stay on your runner unless you publish them. Local comparisons need no service credentials. See [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots).
- Use BackstopJS for URL and viewport scenarios with a local HTML diff report. Run `backstop test` against a saved reference and use `backstop approve` after reviewing changes. With local URLs and reporting, images and reports stay on your runner unless you share them. Local comparison needs no service credentials. See [BackstopJS workflow](https://github.com/garris/BackstopJS#the-backstopjs-workflow).
- Use Chromatic for hosted review if your team approves sending UI assets to a service. Its Storybook workflow uploads your built Storybook, including bundled assets. Its Playwright integration uploads page archives containing DOM, styles and assets. Chromatic captures and stores snapshots for review. Create a Chromatic project and supply its project token through `CHROMATIC_PROJECT_TOKEN` in your shell or CI secret store. Use synthetic data in stories and test pages. See [Chromatic setup](https://www.chromatic.com/docs/quickstart/), [CLI credentials](https://www.chromatic.com/docs/cli/) and [Playwright archives](https://www.chromatic.com/docs/playwright/).

#### Check stories and responsive behavior

- If you use Storybook, add `eslint-plugin-storybook` to lint story source and `@storybook/addon-a11y` to run axe against rendered stories. With Storybook's Vitest addon, set `parameters.a11y.test` to `'error'` to fail on violations. Check keyboard navigation and screen-reader behavior manually. See [Storybook lint](https://storybook.js.org/docs/configure/integration/eslint-plugin) and [accessibility tests](https://storybook.js.org/docs/writing-tests/accessibility-testing).
- Add `storybook-addon-pseudo-states` if you need styling previews for hover or focus. It rewrites selectors for stories. Exercise actual focus order and interaction in a browser. See [Pseudo States usage and limits](https://storybook.js.org/addons/storybook-addon-pseudo-states).
- Choose scenarios for shared layouts and controls such as navigation, forms and dialogs. Use browser developer tools or an existing Playwright suite to check narrow and wide layouts on your supported engines. [Playwright emulation](https://playwright.dev/docs/emulation)
- For reflow, check a vertically scrolling page at 320 CSS px wide. Verify that content and controls stay usable without horizontal page scrolling. Parts that need a two-dimensional layout, such as a data table, can have their own scroll area. [WCAG reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)
- For reduced motion, choose an interaction with visible movement, such as an animated drawer. Enable `prefers-reduced-motion: reduce` and verify that nonessential motion stops or is replaced while controls still work. [WCAG reduced-motion technique](https://www.w3.org/WAI/WCAG22/Techniques/css/C39)
- For keyboard and touch, choose a flow that moves focus, such as opening and closing a dialog. Check visible focus, Tab order and focus return with a keyboard. On representative iOS and Android devices, tap through that flow and check that focused fields stay usable when an on-screen keyboard opens. [WCAG focus visibility](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html) · [ARIA dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)

### TypeScript

Run `bun install` before the checks. If you use mise to provide Bun, run `mise exec -- bun install`.
Commit the generated `bun.lock` with dependency changes.
Edit application code under `src/` and tests under `test/`.
Import from another top folder by its short name, such as `#lib/look/css.ts` or `#boundary/json.ts`. `package.json` lists these names under `imports`. Always write a file's extension after `#`. Keep `./` for files beside or below yours. Our linters reject `../`, and our formatter sorts imports.


- `just typecheck` checks types, and `just test` runs the unit tests.
- Use `just lint-ts` to lint and check formatting. Use `just format` to apply the formatter.
- `just knip` finds unused code and dependencies. Use `just depcruise` to check the dependency graph.
- `just ast-grep` and `just semgrep` run the rule-based code checks.
- `just coverage` enforces coverage thresholds.
- `just e2e` runs Playwright smoke tests and an axe accessibility scan. Install Chromium and WebKit with `bunx --no-install playwright install chromium webkit`.

The TypeScript pre-commit hooks run `just lint-ts` and `just typecheck` for matching files.
The commit-msg hook checks Conventional Commits, and the pre-push hook runs `just check`.

### Set up SvelteKit checks

1. Add `@sveltejs/kit` 3, `svelte` 5, `vite` 8, and `@sveltejs/vite-plugin-svelte` 7 to your app, then run `bun install`.
2. Add `vite.config.ts` or `vite.config.js` with `sveltekit()` in your Vite plugins.
3. In your app's `tsconfig.json`, add `"extends": "$app/tsconfig"` to resolve generated route types and append `"$app/types"` to `compilerOptions.types`. This template's `types` list replaces inherited entries, and SvelteKit emits `tsconfig_invalid` if `"$app/types"` is missing.
4. Remove `src/lib/index.ts` and its `#lib` entry under `imports` in `package.json` until your app needs them. `sv` creates that empty file, and `just knip` reports it as unused.

- `just sync-svelte` generates SvelteKit route types.
- `just typecheck` syncs route types and runs TypeScript with `tsconfig.svelte.json`. Without a Vite config, it runs plain TypeScript checks.
- `just lint-svelte` syncs route types, runs `svelte-check` when you have a Vite config, and runs ESLint on `.svelte` files.

You supply any component library or deployment adapter your app needs. Storybook is a separate option. Its SvelteKit framework mocks routing.

### Accounts on one computer

Our server for accounts runs on your computer with its own database and files, without a Cloudflare account. These commands use Bash.

```bash
export WRAP_APP=service WRAP_WORK_DIR=node_modules/.cache/service
export BETTER_AUTH_SECRET="$(openssl rand -base64 32)"
export GITHUB_CLIENT_ID=none GITHUB_CLIENT_SECRET=none
bunx cf d1 migrations apply 00000000-0000-4000-8000-000000000001 --local --dir src/service/migrations
bunx vite dev --mode sandbox --host 127.0.0.1
```

Open <http://localhost:5173/studio>. Published pages show up at `http://127.0.0.1:5173`. A sandbox accepts sign-in with a password through its API only. Signing in with GitHub needs an OAuth app with `http://localhost:5173/api/auth/callback/github` as its callback.

After local migrations, run `bunx --no-install vite dev src/cleaner --host 127.0.0.1 --port 5174 --strictPort`.
Trigger cleanup on shared local data with `curl --fail-with-body 'http://127.0.0.1:5174/cdn-cgi/local/scheduled'`.

After a change to `src/service/server/schema.ts`, run `bunx drizzle-kit generate` and commit its migration.

### Accounts on Cloudflare

One setup has three Workers that share one database and one bucket: our service, `src/cleaner`, and `src/forwarder`, which gives people's pages an address of their own. Set these values before you build or deploy any of them.

| Value | Meaning |
| --- | --- |
| `WRAP_SETUP_NAME` | Name of this setup. Storage uses it, and each Worker adds `-service`, `-pages` or `-cleaner`. |
| `WRAP_DATABASE_ID` | ID of its D1 database. |
| `WRAP_APP_ORIGIN` | Address where people sign in. |
| `WRAP_PAGES_ORIGIN` | Address of people's pages. |
| `WRAP_CONTACT_EMAIL` | Contact on our privacy page. A public setup needs one. A test version may omit it. |
| `WRAP_OWNER_GITHUB_ID` | GitHub account number for whoever runs this setup and reviews reports. Required with either public origin or with `WRAP_TEST_VERSION=on`. |
| `WRAP_TEST_VERSION` | Set to `on` to limit sign-in to your setup owner and send `noindex` on every response. Leave empty for normal sign-in. |
| `WRAP_INDEX_PAGES` | Set to `on` to let search engines list people's pages on a test version. Its studio stays hidden. Leave empty to hide both. |

After each build of our service, run `just upload-release <bucket>`, then deploy. This uploads scripts, styles and fonts of a release. Without it, a first publication copies them itself and fails on a free Cloudflare plan, which allows 50 fetches for each request.

Deploy our service first, because `src/forwarder` needs it.

### After rendering a new project

Run `git init` in the new project before initializing the integrations.
On native Windows, use `mise exec -- just` for the Just commands below.

Run `just pm init` to set up Beads and initialize SpecScore under `docs/`.

### Local checks

- `just check` runs the project checks in parallel.
- `just lint` checks text, YAML and recipes. On Linux and macOS, it also checks Nix files.
- `just actions` runs actionlint, zizmor and pinact.
- `just describe-api` writes `docs/api/openapi.json` again. Run it after you change `src/boundary/api-contract.ts` or an API route.
- `just compare-api` lists changes that break our API since `origin/main`.
- `just audit-api` sends generated requests to a local service for one minute. It needs port 4177.
- `just audit-deps` uses Bun to find known vulnerabilities in installed dependencies. `just check full` also runs this audit.
- `just lint-ts` uses Oxlint to flag blank JSDoc blocks, `@param` defaults, missing `@throws` descriptions and missing generator `@yields` tags.
- `just links` checks links offline by default.
- `just reuse` checks licence metadata separately from `just check`.

Run `just build` once before using these production audits. Local Playwright runs build their own preview.

- `just audit-html` validates built HTML, including `/admin/`.
- `just audit-bundle` checks Brotli sizes for client JavaScript, CSS and home HTML.
- `just audit-perf` uses Chrome or Chromium to measure home on mobile and desktop. Find reports in `reports/lighthouse/`.

`just lint` uses just-lsp 0.12.0 or newer to analyze recipes. It uses just-shellcheck and ShellCheck to lint shell code in recipes, including imports and modules.
On native Windows, use WSL or CI to run nixfmt, statix and deadnix on Nix files.
Run `nix flake update nixpkgs` to refresh an older dev shell.

### Git hooks

Run `just hooks` to install the project's prek hooks. The pre-commit hook runs REUSE, typos, actionlint, yamllint, rumdl and Gitleaks.
See `.config/prek.yaml` for the file filters and hook stages.

### CI

GitHub Actions runs the jobs in `.github/workflows/checks.yml` on pull requests and pushes to `main`.
Linux and Windows run `just check full` for both events. Choose standard for a shorter manual run.
CI runs REUSE in a separate job and checks external links online.
Our browser job runs these audits plus `just audit-deps`, phone and WebKit tests, and screenshot comparisons. Run `just e2e` yourself to include desktop Chromium, which needs a graphics card. Reports stay available for seven days.

### Accept an intended visual change

Playwright compares home, a project post, open settings, Media and an open picture viewer in light and dark mode. CI compares screenshots on Linux because fonts and canvas rendering differ across systems. Each comparison allows up to 1% differing pixels.

1. Download `browser-reports` from your GitHub Actions run and open its `playwright/` directory.
2. Review each `-actual.png` with its expected image and diff when available. Confirm each difference matches your intended change.
3. Copy approved runner images into `test/e2e/looks/` using each expected path from its test log. Commit those baselines with your change.

Run `just update-looks` in a matching Linux environment to regenerate only screenshot baselines. Review each generated image before committing runner baselines.

### Set up Renovate

Renovate runs weekly and groups eligible updates for automatic merging. To enable its workflow, add your GitHub App client ID as an Actions variable named `APP_CLIENT_ID` and its private key as an Actions secret named `APP_PRIVATE_KEY`.

### Other commands

- `just --list` lists top-level recipes and modules. Use `just --list --list-submodules` to include module recipes.
- `just doctor` prints the platform, project root and core tool versions.
- `just fmt-check` checks the justfile's formatting.
- `just pin` rewrites workflow files to pin actions to commit SHAs.
- `just clean` removes caches listed in its confirmation prompt.
- `just --list pm` lists the management recipes.
- `just pm ready` lists issues that are ready to start.
- `just pm close <id>` closes an issue and verifies its state.
- `just pm sync` exports issues to `.beads/issues.jsonl`.
- `just pm changes` lists SpecScore ideas.
- `just pm skills --harness claude` syncs skills for the installed SpecScore version into this checkout's `.claude/skills/`.

### Add a recipe

Recipes live in `justfile`. Give each recipe a `[group]`, and put a one-line summary on the last comment line above it.
Management recipes live in `.config/just/pm.just`.

### Add a tool or package

Add each tool to `nix/packages.nix` and pin it in `.config/mise.toml`. Never install tools globally.

### Update from the template

Run `just update` to pull template changes. It runs `copier update --answers-file .config/.copier.yml`; Copier reads the answers file name from the command line during an update. Review the diff and resolve conflicts with your project's edits to files from the template. Run `nix flake update nixpkgs` if `just lint` rejects a recipe that `just` can run.
If your previous template revision still declares setup tasks, review it first and pass `--trust` together with `--skip-tasks` for the one-time upgrade to a task-free revision.
If devenv installed your old hook, remove its generated pre-commit hook before running `just hooks` again.

### Management

- `bd` holds tasks and issues in `.beads`. Pass multiple IDs to `just pm close` to close them together. Set `github.repository` in Beads to sync the closed issues to GitHub. The recipe uses `gh` to verify linked issues.
- Run `just pm triage` after GitHub issues change. It pulls them into Beads and refreshes `.beads/issues.jsonl`.
- SpecScore holds change specs in `docs/spec/`. Use `docs/` as the project root and write a change before work that alters tools, recipes or checks.
- Before creating a Feature, set `project.org` and `project.repo` in `docs/specscore.yaml` to your GitHub owner and repository if Copier left them incomplete.
- Run `just pm validate` before opening a pull request that changes the specs.

#### After cloning

1. Run `just pm bootstrap` to rebuild your issue database from `.beads/issues.jsonl`.
2. Run `just pm skills --harness claude` to sync SpecScore skills into this checkout.

Run `just pm ready` to list ready issues.

#### Update from OpenSpec

After `copier update`, activate the updated toolchain.
Copier adds the SpecScore starter files and preserves your existing `openspec/` files.
Convert living requirements into SpecScore Features under `docs/spec/features/` and pending work into Ideas under `docs/spec/ideas/`.
Use `specscore feature new --project docs` and `specscore idea new <slug> --project docs` to create the new documents.

Run `just pm validate` to check the converted specs.
Once validation passes, commit or back up the originals before removing `openspec/` and its old generated skills and commands.
Run `just pm skills --harness claude` to install the new Claude skills in the checkout.

## Licence

Your contribution falls under the licence of this repository.
