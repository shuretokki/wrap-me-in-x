# wrap-me-in-x

Build a portfolio site inside an interface you pick. Files in
`content` describe a person and their projects, and a template
shows them. This repository holds our app and a sample person.

## Table of Contents

- [Run locally](#run-locally)
- [Component page](#component-page)
- [Command line](#command-line)
- [Edit content](#edit-content)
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

Run `bun run storybook` and open <http://localhost:6006>.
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
- `wrap-me-in-x build <dir>` writes a static site to
  `<dir>/build`. Use `--out <dir>` to choose another destination.

See our [command line spec][command-line-spec] for its contract.

[command-line-spec]: docs/spec/features/command-line/README.md

## Edit content

Edit `content/profile.json` for profile details. Add one JSON file per project
in `content/projects/`. Store pictures in `static/media/` and record each
picture’s dimensions and alternative text in its JSON file.
Each build validates content and reports any file with invalid fields.

Set `github` in `content/profile.json` to your GitHub user name for
live numbers. Each visitor's browser then asks GitHub for your
followers and stars. Numbers in your files show first, and stay when
GitHub does not answer. Leave `github` out to contact nobody.

Set `numbers` to choose what shows under your bio, in your order:
`following`, `followers`, `stars` (a total for your projects) and
`projects`. Use `[]` to show none.

Edit `content/look.json` or open **Look** in Sveltia CMS to set
`bodyFont`, `headingFont`, `background`, or `motion`. Select
`plain` for a solid background and `off` to start with motion
paused. A visitor's saved choice and reduced motion setting take
priority over your starting motion setting.

Under `light` or `dark`, set `page`, `text`, `accent`, `picture`,
or `clouds` using opaque hex colours such as `#fff` or `#3448d6`.
Leave any field blank to use its default. A build fails if text or
accent has less than 4.5:1 contrast against its page. Its error
names `content/look.json`, its theme, both colours by role and
their contrast ratio.

Sveltia CMS is available at `/admin/`. Remote GitHub editing needs an OAuth
application for your host.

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

- `wrap-me-in-x publish <dir> --preview draft` builds and uploads to
  a separate link that starts with `draft`.
- `wrap-me-in-x publish <dir> --origin https://example.com` updates
  your live site at that address. It uploads new hashed files before
  switching pages, then checks your live home page.
- Add `--dry-run` to `--origin` to print file lists without uploading.

Publish from `main` and let each publish finish before starting
another.

To edit content at `/admin/`, set `repository` in your site's
`package.json` to `github:owner/name`. Without it, a build leaves
this editor out.

## Credits

- GLSL Studies’ Volumetric Clouds by [Gökay Aydoğan](https://github.com/gokayfem/shader-skills), MIT.
- [Motion](https://motion.dev/) for animation.
- [Lenis](https://lenis.dev/) for smooth wheel scrolling.
- [Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans) and
  [Atkinson Hyperlegible Next](https://fonts.google.com/specimen/Atkinson+Hyperlegible+Next) for typography.
- [Pixelarticons](https://pixelarticons.com/) for icons.

## Contributing

Open an issue to ask a question. PRs accepted.
Follow our [contributor guide](.github/CONTRIBUTING.md) to propose a change.

## License

Apache-2.0 © Tri Rianto Utomo
