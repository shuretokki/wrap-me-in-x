import { env } from "cloudflare:workers";
import { isNotNull } from "drizzle-orm";
import { Effect } from "effect";
import {
  crawlRules,
  sitemap,
  trainingUsage,
} from "#lib/content/crawl.ts";
import { database } from "#service/server/database.ts";
import { ask } from "#service/server/failures.ts";
import { site } from "#service/server/schema.ts";
import { changingFile } from "#service/server/visitors.ts";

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

async function readRelease(address: string, name: string, url: URL) {
  const file = await env.FILES.get(`${name}/crawl.txt`);
  const path = `/${address}`;
  if (file === null) {
    const threads =
      url.pathname === "/sitemap.xml"
        ? await legacyThreads(name, `${url.origin}${path}/`)
        : [];
    return { address, training: false, path, threads };
  }
  const [usage, ...slugs] = (await file.text()).trimEnd().split("\n");
  return {
    address,
    training: usage === trainingUsage(true),
    path,
    threads: slugs,
  };
}

export function hostedCrawl(url: URL, method: string) {
  const robots = url.pathname === "/robots.txt";
  if (!robots && url.pathname !== "/sitemap.xml") {
    return undefined;
  }
  if (method !== "GET" && method !== "HEAD") {
    return undefined;
  }
  const type = robots ? "text/plain" : "application/xml";
  const contentType = `${type}; charset=utf-8`;
  if (method === "HEAD") {
    return changingFile(null, contentType);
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
      const releases = yield* Effect.forEach(
        rows,
        ({ address, name }) =>
          address === null || name === null
            ? Effect.succeed(undefined)
            : ask(() => readRelease(address, name, url)),
        { concurrency: CRAWL_READS_AT_ONCE },
      );
      const live = releases.filter((row) => row !== undefined);
      const body = robots
        ? crawlRules(
            url.origin,
            live
              .filter(({ training }) => training)
              .map((row) => row.address),
          )
        : sitemap(
            url.origin,
            live.flatMap(({ path, threads }) => [
              path,
              ...threads.map((slug) => `${path}/${slug}`),
            ]),
          );
      return changingFile(body, contentType);
    }),
  );
}
