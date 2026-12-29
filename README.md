# wrap-me-in-x

Build a portfolio site inside an interface you pick. Files in
`content` describe a person and their projects, and a template
shows them. This repository holds our app and a sample person.

## Table of Contents

- [Run locally](#run-locally)
- [Component page](#component-page)
- [Command line](#command-line)
- [Edit content](#edit-content)
- [Use with AI agents](#use-with-ai-agents)
- [Templates](#templates)
- [Publish](#publish)
- [Credits](#credits)
- [Contributing](#contributing)
- [License](#license)

## Run locally

```sh
bun install
bun run dev
```

Run `bun run build` to generate static files in `build/`.
Run `just check` after setting up tools from our contributor guide.

## Component page

Run `bun run storybook` and open `http://localhost:6006`.
Pick a component, motion example, or token group from
Storybook’s sidebar. Use Theme and Motion in its toolbar.

Run `bun run build-storybook` to build `storybook-static/`.

## Command line

Use Node 24. Run `node tools/cli/bin.mjs` in place of `wrap-me-in-x`
when using this checkout directly. Your site folder can live
anywhere, and can install this tool as a dependency.

- `wrap-me-in-x new <dir> --name "Alex" --handle alex --yes`
  creates starter content and pictures in an empty folder.
- `wrap-me-in-x validate <dir> --json` reports problems by file
  and field.
- `wrap-me-in-x dev <dir>` previews your site and reloads when
  you edit content or look settings.
- `wrap-me-in-x studio <dir>` opens our editor beside a live preview.
  Drafts stay in your browser for now.
- `wrap-me-in-x build <dir>` writes a static site to
  `<dir>/build`. Use `--out <dir>` to choose another destination.

See our [command line spec][command-line-spec] for its contract.

[command-line-spec]: docs/spec/features/command-line/README.md

## Edit content

Edit `content/profile.json` for profile details and `content/look.json`
for fonts, colours and shapes. Add one JSON file per post in
`content/work/`, and store pictures in `static/media/`. Our
[content fields][content-fields] page explains every field. Each build
validates content and reports any file with invalid fields.

[content-fields]: skills/wrap-me-in-x/references/content.md

In Studio, open **Work** → **Add post** and choose **Project**, **Note**
or **Before and after**. Tap a post to change its words, or open
**Media**, **Thread**, **Links** or **Details** inside it. Unpinning a
post keeps its role and result.

In hosted studio, sign in with GitHub and choose **Connect GitHub** in
**Site**, under **Connections**. This gives your page your verified
login and turns on its GitHub tab. A folder studio uses your login from
your profile file. Use **Disconnect** to remove GitHub settings from
your draft, and **Add projects as posts** to turn selected repositories
into Work posts.

YouTube and Vimeo show a cover from your site. Folder and static Studio
builds fetch covers when you build. Hosted pages and Studio fetch them
through our server. If a cover is unavailable, or your link is from
Spotify or SoundCloud, visitors see a plain Play control. Without
scripts, Play opens your share link.

Sveltia CMS is available at `/admin/`. Remote GitHub editing needs an
OAuth application for your host.

## Use with AI agents

An [agent skill](skills/wrap-me-in-x/SKILL.md) teaches coding agents
how to build and edit a site with this tool. It follows an
[open format](https://agentskills.io/specification) and ships with each
version. In a site folder that installs this tool, run:

```sh
npx skills sync
```

## Edit a hosted draft from a terminal

These commands work from any folder.

- `wrap-me-in-x login --server https://studio.example.com` starts a
  sign-in. Open its address on your phone or computer, sign in, and
  approve your terminal code. Use your Studio address.
- `wrap-me-in-x show` prints your saved draft. Add `--json` for one
  result with its documents and revision.
- `wrap-me-in-x set bio "New bio"` edits a saved draft. You can also
  set `name`, `handle` or `location`. If Studio saves first, run
  `show` and try again.
- `wrap-me-in-x logout` revokes this terminal's sign-in and removes
  its saved credential. Studio Account can revoke any of your
  command line sign-ins.

Later commands use your last selected Studio address. On a first
login, `WRAP_APP_ORIGIN` supplies an HTTPS address when set.

## Templates

An interface lives in its own folder under `src/templates`. Our X
interface is `src/templates/x`. A template takes one `Site` value
from `src/lib/content/schema.ts` and shows it. Content loading,
pixel ink, motion and preferences stay in `src/lib` and
`src/boundary`, where every template can use them.

`src/routes/+page.svelte` picks which template our site uses. Lint
rules stop shared code from importing a template, and stop one
template from importing another.

## Publish

Cloudflare Workers serves a built site. Name its Worker in a
`wrangler.jsonc` file in your site folder, and sign in with
`bunx wrangler login`. Create a new Worker once by running
`wrap-me-in-x build .` and then `bunx wrangler deploy` in that
folder.

Add `"not_found_handling": "404-page"` to `assets` in that file.
Visitors then see your own page at a wrong address.

- `wrap-me-in-x publish <dir> --preview draft` builds and uploads to
  a separate link that starts with `draft`.
- `wrap-me-in-x publish <dir> --origin https://example.com` updates
  your live site at that address. It uploads new hashed files before
  switching pages, then checks your live home page.
- Add `--dry-run` to `--origin` to print file lists without uploading.

Publish from `main` and let each publish finish before starting
another.

A build adds a page for wrong addresses, a privacy page, a security
policy, `robots.txt` and `llms.txt`. `--origin` on `build` or `publish`
also fills `sitemap.xml` and share previews. Our privacy page at
`/privacy` has no link from your home page. It describes
what this software does, including how embedded players load when
a visitor taps Play. Change it before you add anything that collects
data.

To edit content at `/admin/`, set `repository` in your site's
`package.json` to `github:owner/name`. Without it, a build leaves
this editor out.

## Credits

- [Paper Shaders](https://github.com/paper-design/shaders) for six moving backgrounds, Apache-2.0.
- [libphonenumber-js](https://gitlab.com/catamphetamine/libphonenumber-js) for phone numbers in our studio, MIT.
- [svelte-dnd-action](https://github.com/isaacHagoel/svelte-dnd-action) for dragging in our studio, MIT.
- [Bits UI](https://bits-ui.com) for lists and menus in our studio, MIT.
- [Svelte Awesome Color Picker](https://github.com/Ennoriel/svelte-awesome-color-picker) in our studio, MIT.
- [Lenis](https://lenis.dev/) for smooth wheel scrolling.
- [Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans) and
  [Atkinson Hyperlegible Next](https://fonts.google.com/specimen/Atkinson+Hyperlegible+Next) for typography.
- [Pixelarticons](https://pixelarticons.com/), [Lucide](https://lucide.dev/), [Phosphor](https://github.com/phosphor-icons/core), [Hugeicons](https://hugeicons.com/) and [Simple Icons](https://simpleicons.org/) for icons.

## Contributing

Open an issue to ask a question. PRs accepted.
Follow our [contributor guide](.github/CONTRIBUTING.md) to propose a change.

## License

Apache-2.0 © Tri Rianto Utomo
