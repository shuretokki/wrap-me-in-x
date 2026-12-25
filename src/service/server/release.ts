import { env } from "cloudflare:workers";
import { Effect, Schedule } from "effect";
import { z } from "zod";
import { ask, StoreError } from "./failures";

const release = z.object({
  id: z.string(),
  files: z.array(z.string()),
});
const COPIES_AT_ONCE = 6;
const ORIGIN = "https://assets.local";

function readAsset(path: string) {
  return Effect.gen(function* () {
    const res = yield* ask(() => env.ASSETS.fetch(`${ORIGIN}/${path}`));
    return res.ok
      ? res
      : yield* new StoreError({
          cause: `${path} answered ${res.status}`,
        });
  });
}

// two people can copy one file at once, and our store takes one write
// a second.
const again = {
  times: 3,
  schedule: Schedule.spaced("1 second"),
};

function keepFile(path: string) {
  return Effect.gen(function* () {
    const res = yield* readAsset(path);
    const contentType =
      res.headers.get("content-type") ?? "application/octet-stream";
    yield* ask(async () =>
      env.FILES.put(path, await res.arrayBuffer(), {
        httpMetadata: { contentType },
      }),
    );
  }).pipe(Effect.retry(again));
}

/**
 * Keep scripts, styles and fonts of this release for good.
 *
 * A stored page names files of one release, and a next release removes
 * them from our server. Each release copies its files once.
 *
 * @param html - Page that somebody publishes.
 * @returns Nothing, or a `StoreError` when a file is not kept.
 */
export function keepRelease(html: string) {
  return Effect.gen(function* () {
    // pages of a development server name no files of a release.
    if (!html.includes("/immutable/")) {
      return;
    }
    const list = yield* readAsset("release.json");
    const raw = yield* ask(() => list.json());
    const doc = release.safeParse(raw);
    if (!doc.success) {
      return yield* new StoreError({ cause: doc.error });
    }
    const { id, files } = doc.data;
    if (!html.includes(`/${id}/`)) {
      return yield* new StoreError({
        cause: `page and ${id} belong to different releases`,
      });
    }
    const marker = `releases/${id}`;
    if ((yield* ask(() => env.FILES.head(marker))) !== null) {
      return;
    }
    yield* Effect.all(files.map(keepFile), {
      concurrency: COPIES_AT_ONCE,
    });
    // this comes last, because it says that every file is here.
    yield* ask(() => env.FILES.put(marker, "")).pipe(
      Effect.retry(again),
    );
  });
}
