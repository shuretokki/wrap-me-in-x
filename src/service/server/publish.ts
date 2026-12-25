import { env } from "cloudflare:workers";
import { and, eq, sql } from "drizzle-orm";
import { Effect } from "effect";
import { GITHUB_LOGIN_HEADER } from "../../lib/content/calendar";
import { lookStyles } from "../../lib/look/css";
import theme from "../../styles/theme.css?raw";
import { checkAddress } from "../address";
import { database } from "./database";
import { ask, Refusal, StoreError } from "./failures";
import { keepRelease } from "./release";
import { site } from "./schema";
import { GITHUB_OUTAGE_MESSAGE, readDocs } from "./site-docs";
import { checkFree, findOwn } from "./sites";

const POLICY = "content-security-policy";

/**
 * Write one site's colours and fonts as a stylesheet.
 *
 * @param draft - Stored draft.
 * @returns CSS without font imports, because our pages hold all fonts.
 */
function writeLook(draft: string) {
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
    return css.replaceAll(/@import [^;]+;\n?/g, "");
  });
}

const drop = (name: string | null) =>
  name === null
    ? Effect.void
    : ask(() => env.FILES.delete([`${name}.html`, `${name}.css`]));

function drawPage(
  address: string,
  draw: (path: string) => Promise<Response>,
) {
  return Effect.gen(function* () {
    const res = yield* ask(() => draw(`/${address}`));
    if (res.status === 503) {
      return yield* new Refusal({
        status: 503,
        message: GITHUB_OUTAGE_MESSAGE,
      });
    }
    const policy = res.headers.get(POLICY);
    if (!res.ok || policy === null) {
      return yield* new StoreError({
        cause: `page answered ${res.status}`,
      });
    }
    return {
      policy,
      html: yield* ask(() => res.text()),
      login: res.headers.get(GITHUB_LOGIN_HEADER),
    };
  });
}

function storePage(
  name: string,
  files: {
    html: string;
    css: string;
    policy: string;
    login: string | null;
  },
) {
  const html = files.html.replace(
    "</head>",
    `<link rel="stylesheet" href="/look/${name}.css"></head>`,
  );
  const { policy, login } = files;
  const customMetadata =
    login === null ? { policy } : { policy, github: login };
  // one after another, or a late write could follow our cleanup.
  return ask(async () => {
    await env.FILES.put(`${name}.css`, files.css);
    await env.FILES.put(`${name}.html`, html, { customMetadata });
  }).pipe(Effect.tapError(() => drop(name).pipe(Effect.ignore)));
}

/**
 * Make a page from a saved draft and show it to everybody.
 *
 * Files come first. One last step in our database then changes address
 * and page together. Any failure leaves an earlier page as it was.
 *
 * @param userId - Person who signed in.
 * @param raw - Wanted address.
 * @param draw - Loads a page of this app on behalf of this person.
 * @returns Address of a live page.
 */
export function publish(
  userId: string,
  raw: string,
  draw: (path: string) => Promise<Response>,
) {
  return Effect.gen(function* () {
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
    yield* checkFree(own.id, address);
    const css = yield* writeLook(own.draft);
    const page = yield* drawPage(address, draw);
    yield* keepRelease(page.html);
    const name = `pages/${own.id}/${crypto.randomUUID()}`;
    yield* storePage(name, { ...page, css });
    const done = yield* ask(() =>
      database()
        .update(site)
        .set({
          address,
          published: name,
          generation: own.generation + 1,
        })
        .where(
          and(
            eq(site.id, own.id),
            eq(site.revision, own.revision),
            eq(site.generation, own.generation),
            sql`not exists (select 1 from site as other where other.address = ${address} and other.id <> ${own.id})`,
          ),
        )
        .returning({ id: site.id }),
    );
    if (done.length === 0) {
      yield* drop(name);
      yield* checkFree(own.id, address);
      return yield* new Refusal({
        status: 409,
        message: "Your site changed while we published. Try again.",
      });
    }
    yield* drop(own.published).pipe(Effect.ignore);
    return { url: `${env.PAGES_ORIGIN}/${address}` };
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
    const own = yield* findOwn(userId);
    yield* ask(() =>
      database()
        .update(site)
        .set({
          published: null,
          generation: sql`${site.generation} + 1`,
        })
        .where(eq(site.userId, userId)),
    );
    yield* drop(own?.published ?? null).pipe(Effect.ignore);
    return { published: false as const };
  });
}
