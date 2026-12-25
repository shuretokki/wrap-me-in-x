import { env } from "cloudflare:workers";
import { isNotNull } from "drizzle-orm";
import { Effect } from "effect";
import { ABOUT_FILE, crawlRules, sitemap } from "#lib/content/crawl.ts";
import { database } from "#service/server/database.ts";
import { ask } from "#service/server/failures.ts";
import { site } from "#service/server/schema.ts";
import { changingFile } from "#service/server/visitors.ts";
import { keyFromSlug } from "#service/thread-address.ts";

const CRAWL_READS_AT_ONCE = 6;

async function legacyThreads(name: string, prefix: string) {
  const file = await env.FILES.get(`${name}.html`);
  const paths: Array<string> = [];
  if (file !== null) {
    const res = new HTMLRewriter()
      .on("a.thread[href]", {
        element(el) {
          const href = el.getAttribute("href");
          if (href !== null && href.startsWith(prefix)) {
            paths.push(href.slice(prefix.length));
          }
        },
      })
      .transform(new Response(file.body));
    await res.body?.pipeTo(new WritableStream());
  }
  return paths;
}

async function releasePaths(
  origin: string,
  address: string,
  name: string,
) {
  const file = await env.FILES.get(`${name}/crawl.txt`);
  const path = `/${address}`;
  const slugs =
    file === null
      ? await legacyThreads(name, `${origin}${path}/`)
      : (await file.text()).split("\n");
  const paths = [path];
  if ((await env.FILES.head(`${name}/${ABOUT_FILE}`)) !== null) {
    paths.push(`${path}/${ABOUT_FILE}`);
  }
  return paths.concat(
    slugs
      .filter((slug) => keyFromSlug(slug) !== undefined)
      .map((slug) => `${path}/${slug}`),
  );
}

export function hostedCrawl(url: URL, method: string) {
  if (method !== "GET" && method !== "HEAD") {
    return undefined;
  }
  if (url.pathname === "/robots.txt") {
    return changingFile(
      method === "HEAD" ? null : crawlRules(url.origin, "hosted"),
      "text/plain; charset=utf-8",
    );
  }
  if (url.pathname !== "/sitemap.xml") {
    return undefined;
  }
  const type = "application/xml; charset=utf-8";
  if (method === "HEAD") {
    return changingFile(null, type);
  }
  return Effect.runPromise(
    Effect.gen(function* () {
      const rows = yield* ask(() =>
        database()
          .select({ address: site.address, name: site.published })
          .from(site)
          .where(isNotNull(site.published))
          .orderBy(site.address),
      );
      const paths = yield* Effect.forEach(
        rows,
        ({ address, name }) =>
          address === null || name === null
            ? Effect.succeed([])
            : ask(() => releasePaths(url.origin, address, name)),
        { concurrency: CRAWL_READS_AT_ONCE },
      );
      return changingFile(sitemap(url.origin, paths.flat()), type);
    }),
  );
}
