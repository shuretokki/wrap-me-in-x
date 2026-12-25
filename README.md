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
- `wrap-me-in-x studio <dir>` opens our editor beside a live preview.
  Drafts stay in your browser for now.
- `wrap-me-in-x build <dir>` writes a static site to
  `<dir>/build`. Use `--out <dir>` to choose another destination.

See our [command line spec][command-line-spec] for its contract.

[command-line-spec]: docs/spec/features/command-line/README.md

## Edit content

Edit `content/profile.json` for profile details. Add one JSON file per post
in `content/work/`. Store pictures in `static/media/` and record each
picture’s dimensions and alternative text in its JSON file.
Each build validates content and reports any file with invalid fields.

For a folder site, set `github` in `content/profile.json` to your GitHub
login for live numbers. Each visitor's browser then asks GitHub for your
followers and stars. Numbers in your files show first, and stay when
GitHub does not answer. Leave `github` out to contact nobody.

Set `githubTab.shown` to `true` to add a GitHub tab beside Work and
Media. It shows public project and follower counts, plus
projects and 30 days of public activity. List up to six repository
names in `githubTab.projects` to set their order. Leave this list
empty to show projects with most stars. Forks and archived projects
stay out of this list. This tab shows total stars when GitHub
returns fewer than 100 repositories.

To include a contribution graph in a folder build, set `GITHUB_TOKEN` in
your build environment and enable your GitHub tab. Use a token with access
to GitHub's GraphQL API and no access to private repositories. Your build
publishes this calendar. Keep your token in your environment or CI secrets.
If this token is missing or GitHub fails, your build prints a note
and continues.

In hosted studio, sign in with GitHub and choose **Connect GitHub** in
**Integrations**. This gives your page your verified login and turns on
its GitHub tab. A folder studio uses your login from your profile file.
Use **Disconnect** to remove GitHub settings from your draft.
Use **Add projects as posts** there to turn selected repositories
into Work posts. In **Look**, use **Layout** to set **Top bar** to
**Name** or **Tabs only**.

Set `numbers` to choose what shows under your bio, in your order:
`following`, `followers`, `stars` (GitHub stars on linked work) and
`posts`. Use `[]` to show none.

Set `footer` to change how your page ends. `title` and `text` hold your
words, and an empty one hides its line. `layout` is `standard`
or `centered`. `art` is `default`, `none`, or
`image` with your own `image`. Set `hidden` to `true` for no footer.

Set `links` to list up to 8 other places to find you. They show below
your bio in one row, named after each site unless you give a `label`.

Set `experience` to list roles, newest first. Each has a `role`, and
may have a `place`, a `from` and a `to` date. Set `cv` to a PDF in
`static/media`, such as `/media/cv.pdf`, or to a link.

Set `action` to change your main button: its `text`, its `url`, or
`hidden` to leave it out.

Set `contact` to an email address, a phone number that starts with
`+`, or a link, or to a list of up to 4 of these. Each gets a button in
your footer. Without one, a button leads to your first link.

`location` and `since` are optional lines below your bio.

A post needs at least one of `title`, `text`, `player` or a picture.
Titles appear above post text. In a picture viewer, both sit below
its picture. Omit `title` to show a post without a heading. Labels use
its first words or `Post` when it has no title or text.

In Studio, open **Work** → **Add** and choose **Project**, **Note** or
**Before and after**. With exactly two pictures, turn on **Before and
after** in **Pictures**, or set `compare` to `true` in JSON. Put Before
first and After second. Both pictures also appear in Media.

`date` takes a year, a month or a day. `links` name themselves unless
you give a `label`, and `credits` hold facts such as a client or a
role. Set `workLabel` in your profile to rename this tab.

Set `pinned` to `true` to move a post above ordinary posts. Work shows
up to four pinned posts in your order. Media lists pictures in Work
order.
Use `role` and `result` to say what you did and what changed, up to 80
characters each after trimming. Both appear on posts and in their
picture viewer. In Studio, open **Work** → **Text** to find
**Pin to top**, **My role** and **Result**. Unpinning keeps both
fields' text.

Set `player` to one HTTPS share link from YouTube, Vimeo, Spotify or
SoundCloud. In Studio, open **Work** → **Video or sound**. Use a public
SoundCloud track or set link.

YouTube and Vimeo show a cover from your site. Folder and static Studio
builds fetch covers when you build. Hosted pages and Studio fetch them
through our server. If a cover is unavailable, or your link is from
Spotify or SoundCloud, visitors see a plain Play control. Tap or press
Enter to play in place. Without scripts, Play opens your share link.

Add `steps` to continue a post as a thread, up to 12 steps for each
post and 20 threads for each site. A step holds an optional `title`,
`text` and up to 4 `pictures`, and needs text or a picture. In Studio,
open **Work** → **Thread**. Your feed shows one step below its post.
In Work's picture viewer, step pictures follow their post's pictures.
When more steps remain, a link such as **Show 2 more** opens a full
thread. A folder site uses `/post/` and your file name.

Edit `content/look.json` or open **Look** in Sveltia CMS.

- `background` takes an `image`, an `effect` of `shader` or `none`,
  a `pixelSize` from 1 to 12 and a `speed` from 0 to 4. Without an
  image, `shader` picks a moving one: `noise`, `warp`,
  `dots`, `waves`, `ripple` or `swirl`. An image shows as it is.
  Set its `effect` to `shader` to draw it with a `pattern`, and
  `overlay` to `true` to move a shader over it. `strength` from 0.1
  to 1 fades all of this.
- `pictures` has an `effect`: `shader` or `none`, a `pixelSize`, and
  a `pattern`: `squares`, `dots`, `lines` or `grain`. `shows` picks
  what comes first: `shader` or `original`. A tap switches between
  both unless `tap` is `false`. A post can set its own `shows`.
- `banner`, `avatar` and `footer` give one picture its own shader:
  `original`, `squares`, `dots`, `lines` or `grain`.
- `shape` gives buttons, menus, your profile picture and post pictures
  one outline: `notched`, `square` or `round`.
- `buttons` has a `color`: `text`, `accent` or `light`.
- `icons` chooses `pixelarticons`, `lucide`, `phosphor` or `hugeicons`.
- `bodyFont`, `headingFont` and `buttonFont` choose fonts:
  `pixelify`, `jersey-10`, `geist-pixel`, `bitcount`, `vt323`,
  `silkscreen`, `atkinson`, `hanken`, `inter`, `space-grotesk`,
  `bricolage`, `newsreader`, `instrument-serif` or `jetbrains-mono`.
- `motion` set to `off` starts with motion paused. A visitor's saved choice and reduced motion setting take
priority over your starting motion setting.

Under `light` or `dark`, set `page`, `text`, `accent`, `picture`,
or `background` using opaque hex colours such as `#fff` or `#3448d6`.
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
- [Pixelarticons](https://pixelarticons.com/), [Lucide](https://lucide.dev/), [Phosphor](https://phosphoricons.com/), [Hugeicons](https://hugeicons.com/) and [Simple Icons](https://simpleicons.org/) for icons.

## Contributing

Open an issue to ask a question. PRs accepted.
Follow our [contributor guide](.github/CONTRIBUTING.md) to propose a change.

## License

Apache-2.0 © Tri Rianto Utomo
