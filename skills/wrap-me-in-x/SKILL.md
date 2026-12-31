---
name: wrap-me-in-x
description: Create, edit, check and publish a personal portfolio site with wrap-me-in-x, a tool that shows a person and their work as an X-style profile. Use when someone asks for a portfolio or personal site with this tool, or when a folder holds content/profile.json, content/look.json and content/work/, or lists wrap-me-in-x in package.json. Covers adding posts, projects, threads, pictures, videos, links, fonts and colours.
license: Apache-2.0
compatibility: Requires Node.js 24 and this tool, installed in a site folder or checked out from its repository. Publishing needs a Cloudflare account.
---

# Wrap me in X

A site is a folder of JSON files and pictures. You edit those files,
and this tool checks, previews and builds them. You write no HTML, CSS
or scripts.

| Path | Holds |
| --- | --- |
| `content/profile.json` | Name, bio, links, experience, contact, footer |
| `content/look.json` | Fonts, colours, shapes, background. `{}` is a complete look |
| `content/work/<name>.json` | One post. Its file name becomes its address |
| `static/media/` | Pictures and a CV, all in one flat folder |

## Run commands

In a site folder with `wrap-me-in-x` in its `package.json`, run
`bunx --no-install wrap-me-in-x <command> .` or
`npx --no-install wrap-me-in-x <command> .`. In a checkout of this
tool, run `node tools/cli/bin.mjs <command> <site folder>`.

| Command | Result |
| --- | --- |
| `new <dir> --name "Alex Doe" --handle alex --yes` | Starter site in an empty folder |
| `validate <dir> --json` | Every problem by file and field |
| `dev <dir> --json` | Local preview that keeps running and reloads on edits |
| `build <dir>` | Static site in `<dir>/build` |
| `publish <dir> --preview draft` | Upload to a separate link |
| `publish <dir> --origin https://example.com` | Update a live site |

With `--json`, stdout holds one object with `ok`. Exit codes are 0 for
success, 1 for failure, 2 for wrong arguments and 3 for content
problems.

## Edit a hosted draft

Use these commands from any folder. Ask this person to approve their
own code in Studio. Never ask for a token or an approval code in chat.

| Command | Result |
| --- | --- |
| `login --server https://studio.example.com` | Start sign-in at your Studio address |
| `show --json` | Read your saved draft and its revision |
| `set bio "New bio"` | Edit `name`, `handle`, `bio`, `location` or `since` |
| `set cv https://example.com/cv.pdf` | Link a public CV, or supply an empty string to clear it |
| `upload photo.webp --json` | Upload a private JPEG, PNG or WebP and return its picture reference |
| `apply draft.json` | Save an edited draft at its original revision |
| `release alex 4` | Publish revision 4 at address alex with owner approval |
| `logout` | Revoke and remove this terminal sign-in |

Run `show --json > draft.json` in a private folder. Edit `docs.profile`
for links, `docs.work` for projects and each post's `steps` for threads.
Add an uploaded `picture` object to a post or step's `pictures` with
descriptive `alt` text. Keep existing IDs and revision. Run `apply`
to save privately. If Studio has a newer draft, read it again and
reapply your edits. Review changes with `show --json` before release.
Get explicit permission for publication and confirm its address.
Earlier sessions need a fresh login to grant these permissions.

## Create or edit a site

1. Collect facts from this person: name, handle, a short bio, links,
   and work they want to show. Ask for what is missing. Never invent
   a job, a client, a number or a quote.
2. For a new site, run `new`. For an existing one, read its files
   first and change only what was asked.
3. Read [references/content.md](references/content.md) before writing
   any field. Unknown fields are errors.
4. Copy pictures into `static/media/` and record their real size, as
   shown below.
5. Run `validate --json`. Fix each problem and repeat until `ok` is
   `true`.
6. Run `dev` in your background, open its `url`, and look at your
   result on a phone width and a wide screen if you can.
7. Publish only when this person asks for it.

Replace every starter value after `new`: `bio`, `location` and
`since` in `content/profile.json`, both profile pictures, and
`content/work/bookbinder.json`. Validation accepts these samples, and
visitors would read them as facts. Delete a sample file or an optional
field when you have nothing true to put there.

`avatar` and `banner` are required. Without pictures from this person,
keep both starter ones and say clearly that they are placeholders.

## Write a post

A project:

```json work
{
  "title": "Tide clock",
  "text": "Shows when it is safe to walk to our island.",
  "date": "2026-05",
  "role": "Design and code",
  "pictures": [
    {
      "src": "/media/tide-clock.webp",
      "alt": "Round wooden clock with one blue hand",
      "width": 1536,
      "height": 1024
    }
  ],
  "links": [{ "url": "https://example.com/tide-clock" }]
}
```

A thread that tells how something was made, with a video:

```json work
{
  "title": "Building a tide clock",
  "player": "https://youtu.be/aqz-KE-bpKQ",
  "steps": [
    { "text": "It started with a paper table on our fridge.", "pictures": [] },
    { "title": "First hand", "text": "Cut from one spoon.", "pictures": [] }
  ]
}
```

## Add a picture

1. Save it as WebP, AVIF, PNG or JPEG. Use letters, digits, `.`, `_`
   and `-` in its name, without spaces or subfolders.
2. Read its size with `npx --no-install image-dimensions <file>`, which
   prints a value such as `1536x1024`. Validation names a real size
   when yours differs. A phone may store a photo sideways, which swaps
   both numbers. Record that photo as it looks when upright.
3. Point to it as `/media/<file>`. Leave out `static`.
4. Describe what it shows in `alt`.

## Mistakes to avoid

- Work lists newest `date` first. A post without a date goes last. To
  move one post up, set `pinned` to `true` instead of changing its date.
- Renaming a post file changes its address and breaks shared links.
- Each step needs a `pictures` list, even an empty one.
- Every link starts with `https://`. Players take a share link from
  YouTube, Vimeo, Spotify or SoundCloud, never embed code.
- Text is plain. Markdown and HTML show as typed, and line breaks fold
  into spaces.
- Colours need 4.5:1 contrast for `text` and `accent` against `page`.
  Check `light` and `dark` apart, because one can pass alone.
- Leave a field out to get its default. Set only what this person
  wants to differ. An `accent` works without `page` and `text`.
- `build/` is generated. Edit content and build again.

## Publish

Publishing puts a person's name and work in public. Get a clear yes
first, and show them a `--preview` link before `--origin`.

A site folder needs a `wrangler.jsonc` that names its Worker, and a
signed-in Wrangler. Signing in opens a browser, which this person does
alone. Never ask for an API token in chat. `--dry-run` with `--origin`
lists files without uploading.
