# Content fields

Every field of each file in a site folder. Fields are optional unless
marked required. An unknown field is an error. Validation reports each
problem by file and field.

- [Shared shapes](#shared-shapes)
- [Profile](#profile)
- [Work](#work)
- [Look](#look)

## Shared shapes

- **Picture**: `src` such as `/media/name.webp`, `width` and `height`
  in whole pixels, all required. `alt` describes it. Without `alt`, a
  name such as "Picture of Tide clock" stands in.
- **Link**: `url`, required, starting with `https://`. `label` replaces
  a name taken from its address.
- **Date**: `2026`, `2026-05` or `2026-05-21`.

## Profile

`content/profile.json` describes one person.

- `name`, `handle` and `bio`, all required. Write `handle` without `@`.
  Our studio stops a bio at 160 characters.
- `avatar` and `banner`, both required pictures. A square avatar and a
  banner three times as wide as it is tall fit best.
- `location` and `since` are lines below a bio, such as
  `Here since 2020`.
- `links` lists up to 8 places to find this person, in one row.
- `contact` is an email address, a phone number that starts with `+`,
  a link, or a list of up to 4 of these. Each gets a button in a
  footer. Without one, a button leads to a first link.
- `experience` lists up to 12 roles, newest first. Each has a required
  `role`, and may have a `place`, a `from` date and a `to` date. Leave
  out `to` for a role that goes on.
- `cv` is a PDF such as `/media/cv.pdf`, or a link.
- `action` changes a main button: its `text` of up to 16 characters,
  its `url`, or `hidden` set to `true` to leave it out.
- `workLabel` renames a Work tab, in up to 20 characters.
- `showPosts` set to `true` shows a post count.
- `footer` changes how a page ends. `title` holds up to 80 characters
  and `text` up to 200. An empty one hides its line. `layout` is
  `standard` or `centered`. `art` is `default`, `none`, or `image`
  with a picture in `image`. `hidden` set to `true` removes it all.
- `github` is a GitHub login. Each visitor's browser then asks GitHub
  for public repositories and their stars. Leave it out to contact
  nobody.
- `githubTab` adds a GitHub tab when `shown` is `true`. `projects`
  lists up to 6 repository names in order. An empty list shows
  projects with most stars. Forks and archived projects stay out.

A contribution graph needs `GITHUB_TOKEN` in a build environment and a
GitHub tab. Its token needs access to GitHub's GraphQL API and none to
private repositories. Without it, a build prints a note and continues.

## Work

Each file in `content/work/` is one post. A post needs a `title`,
`text`, a `player` or a picture.

- `title` shows above `text`. Leave it out for a short note.
- `date` sorts posts, newest first.
- Set `hidden` to `true` to hide a post and its thread on your next
  publish. Set it to `false` or omit it to show that post again.
- `pinned` set to `true` moves a post above others. Up to 4 count.
- `role` says what this person did and `result` what changed, each in
  up to 80 characters.
- `pictures` lists up to 12 pictures. They also show in Media.
- `compare` set to `true` turns exactly two pictures into a before and
  after slider, with before first.
- `player` is one public share link from YouTube, Vimeo, Spotify or
  SoundCloud. It plays in place after a tap.
- `links` lists up to 6 links.
- `credits` lists up to 8 facts, each with a `label` and a `value`,
  such as a client or materials.
- `steps` continues a post as a thread of up to 12 steps, in up to 20
  posts for each site. A step has a required `pictures` list of up to 4,
  an optional `title` and `text`, and needs text or a picture. A thread
  opens at `/post/` and its file name.
- `shows` is `shader` or `original`, for pictures in this post only.

## Look

`content/look.json` changes how a site looks. `{}` keeps every default.

- `bodyFont`, `headingFont` and `buttonFont` take one of `atkinson`,
  `hanken`, `inter`, `space-grotesk`, `bricolage`, `newsreader`,
  `instrument-serif`, `jetbrains-mono`, `vt323`, `silkscreen`,
  `pixelify`, `jersey-10`, `geist-pixel` or `bitcount`.
- `light` and `dark` each take `page`, `text`, `accent`, `picture` and
  `background`, as hex colours such as `#fff` or `#3448d6`. Validation
  fails when `text` or `accent` has less than 4.5:1 contrast against
  `page`.
- `background` has an `effect` of `shader` or `none`. Without an
  `image`, `shader` picks a moving one: `noise`, `warp`, `dots`,
  `waves`, `ripple` or `swirl`. `speed` runs from 0 to 4, `pixelSize`
  from 1 to 12 and `strength` from 0.1 to 1. With an `image`, an
  `effect` of `shader` draws it with a `pattern`, and `overlay` set to
  `true` moves a shader over it.
- `pictures` has an `effect` of `shader` or `none`, a `pattern` of
  `squares`, `dots`, `lines` or `grain`, and a `pixelSize`. `shows`
  picks what comes first: `shader` or `original`. A tap switches
  between both unless `tap` is `false`.
- `banner`, `avatar` and `footer` each give one picture its own
  pattern, or `original` for none.
- `shape` is `notched`, `square` or `round`, for buttons, menus and
  pictures.
- `buttons` has a `color`: `text`, `accent` or `light`.
- `icons` is `pixelarticons`, `lucide`, `phosphor` or `hugeicons`.
- `topBar` is `name` or `tabs`, for a name bar or tabs alone.
- `motion` is `on` or `off`, where `off` starts with motion paused. A
  visitor's own choice comes first.
