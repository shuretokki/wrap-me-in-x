import { env } from "cloudflare:workers";
import { and, eq, exists, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { Clock, Effect } from "effect";
import { ABOUT_FILE, aboutText } from "#lib/content/crawl.ts";
import { visibleWork } from "#lib/content/site.ts";
import { lookStyles } from "#lib/look/css.ts";
import { checkAddress } from "#service/address.ts";
import { database } from "./database";
import { drawPages } from "./draw-pages.ts";
import { ask, Refusal } from "./failures";
import { freeAddressCondition } from "./held-address";
import { dropPublication, unpublishSite } from "./leave";
import { checkPublishingBlock, mayPublish } from "./owner";
import { keepRelease } from "./release";
import { picture, site } from "./schema";
import { readDocs } from "./site-docs";
import { checkFree, findOwn } from "./sites";
import theme from "#styles/theme.css?raw";

/**
 * Prepare a saved draft for publication.
 *
 * @param draft - Stored draft.
 * @returns Profile, posts and CSS without font imports, or a refusal
 * if draft content or colours fail validation.
 */
function prepareDraft(draft: string) {
  return Effect.gen(function* () {
    const docs = yield* readDocs(draft);
    const problems: Array<string> = [];
    const css = lookStyles(docs.look, theme, (_, message) => {
      problems.push(message);
    });
    if (problems.length > 0) {
      yield* new Refusal({
        status: 400,
        message: problems.join(", "),
      });
    }
    return {
      css: css.replaceAll(/@import [^;]+;\n?/g, ""),
      work: visibleWork(docs.work),
      profile: docs.profile,
    };
  });
}

function drop(name: string | null) {
  return dropPublication(env.FILES, name);
}

function storePage(
  path: string,
  name: string,
  page: {
    html: string;
    policy: string;
    login: string | null;
  },
) {
  const html = page.html.replace(
    "</head>",
    `<link rel="stylesheet" href="/look/${name}.css"></head>`,
  );
  const { policy, login } = page;
  const customMetadata =
    login === null ? { policy } : { policy, github: login };
  return ask(() =>
    env.FILES.put(`${path}.html`, html, { customMetadata }),
  );
}

// a page names each picture that it shows, and hidden ones stay private.
const shownPictures = (texts: ReadonlyArray<string>) => [
  ...new Set(
    texts.flatMap((text) =>
      Array.from(
        text.matchAll(/\/media\/([\da-f]{64}\.\w+)/g),
        ([, name]) => name,
      ),
    ),
  ),
];

/**
 * Make a page from a saved draft and show it to everybody.
 *
 * Files come first. One last step in our database then changes address
 * and page together. Any failure leaves an earlier page as it was.
 *
 * @param userId - Person who signed in.
 * @param target - Requested address with an optional terminal revision check.
 * @param draw - Loads a page of this app on behalf of this person.
 * @returns Address of a live page.
 */
export function publish(
  userId: string,
  target: {
    address: string;
    terminal?: { revision: number; guard: SQL };
  },
  draw: (path: string) => Promise<Response>,
) {
  const { address: raw, terminal } = target;
  return Effect.gen(function* () {
    const db = database();
    const checkBlock = checkPublishingBlock(
      db,
      userId,
      env.CONTACT_EMAIL,
    );
    yield* checkBlock;
    const checked = checkAddress(raw);
    if (checked.isErr()) {
      return yield* new Refusal({
        status: 400,
        message: checked.error,
      });
    }
    const address = checked.value;
    const own = yield* findOwn(userId);
    if (own === undefined) {
      return yield* new Refusal({
        status: 404,
        message: "Save your site first.",
      });
    }
    if (terminal !== undefined && own.revision !== terminal.revision) {
      return yield* new Refusal({
        status: 409,
        message: "Review your latest draft before publishing.",
      });
    }
    yield* checkFree(own.id, address);
    const { css, work, profile } = yield* prepareDraft(own.draft);
    const pages = yield* drawPages(address, work, draw);
    const prefix = `/${address}/`;
    const threads = pages
      .slice(1)
      .map(({ path }) => path.slice(prefix.length))
      .join("\n");
    yield* keepRelease(pages[0]?.html ?? "");
    const name = `pages/${own.id}/${crypto.randomUUID()}`;
    const url = `${env.PAGES_ORIGIN}/${address}`;
    yield* Effect.gen(function* () {
      yield* ask(() => env.FILES.put(`${name}.css`, css));
      yield* ask(() => env.FILES.put(`${name}/crawl.txt`, threads));
      yield* ask(() =>
        env.FILES.put(`${name}/${ABOUT_FILE}`, aboutText(profile, url)),
      );
      for (const page of pages) {
        yield* storePage(`${name}${page.suffix}`, name, page);
      }
    }).pipe(Effect.tapError(() => drop(name).pipe(Effect.ignore)));
    const now = yield* Clock.currentTimeMillis;
    const shown = JSON.stringify(
      shownPictures([css, ...pages.map(({ html }) => html)]),
    );
    const live = db
      .select({ id: site.id })
      .from(site)
      .where(and(eq(site.id, own.id), eq(site.published, name)));
    const goLive = db
      .update(site)
      .set({
        address,
        published: name,
        publishedRevision: own.revision,
        notice: null,
        generation: own.generation + 1,
      })
      .where(
        and(
          eq(site.id, own.id),
          eq(site.revision, own.revision),
          eq(site.generation, own.generation),
          terminal?.guard,
          mayPublish(db, userId),
          freeAddressCondition(own.id, address, now),
        ),
      )
      .returning({ id: site.id });
    // one long list of names would pass our database's limit of values.
    const openPictures = db
      .update(picture)
      .set({
        published: sql`${picture.name} in (select value from json_each(${shown}))`,
      })
      .where(and(eq(picture.userId, userId), exists(live)));
    const [done] = yield* ask(() => db.batch([goLive, openPictures]));
    if (done.length === 0) {
      yield* drop(name).pipe(Effect.ignore);
      yield* checkBlock;
      yield* checkFree(own.id, address);
      return yield* new Refusal({
        status: 409,
        message: "Your site changed while we published. Try again.",
      });
    }
    yield* drop(own.published).pipe(Effect.ignore);
    return { url };
  });
}

/**
 * Take a page down. Its draft and its address stay.
 *
 * @param userId - Person who signed in.
 * @returns Confirmation that nobody can see it.
 */
export function unpublish(userId: string) {
  return Effect.gen(function* () {
    const own = yield* unpublishSite(database(), userId);
    yield* drop(own?.published ?? null).pipe(Effect.ignore);
    const published: false = false;
    return { published };
  });
}
