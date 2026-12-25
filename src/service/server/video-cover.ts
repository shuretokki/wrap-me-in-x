import { ResultAsync } from "neverthrow";
import { fetchCover, isCoverPath } from "#boundary/video-cover.ts";

const COVER_CACHE_SEC = 3600;
type CoverCache = Pick<Cache, "match" | "put">;

const missing = () =>
  new Response(null, {
    status: 404,
    headers: { "cache-control": "no-store" },
  });

/**
 * Serve a video cover even when cache storage is unavailable.
 *
 * @param request - Incoming request for a cover.
 * @param openCache - Function that opens storage for reusable covers.
 * @param fetchSource - Function that sends requests to video services.
 * @returns A cover response or HTTP 404 for an unsupported request or
 * unavailable cover.
 */
export async function serveCover(
  request: Request,
  openCache: () => Promise<CoverCache>,
  fetchSource?: Parameters<typeof fetchCover>[1],
) {
  const url = new URL(request.url);
  const head = request.method === "HEAD";
  if (
    (!head && request.method !== "GET") ||
    !isCoverPath(url.pathname)
  ) {
    return missing();
  }

  const key = `${url.origin}${url.pathname}`;
  const cache = (
    await ResultAsync.fromPromise(openCache(), String)
  ).unwrapOr(undefined);
  let res =
    cache === undefined
      ? undefined
      : (
          await ResultAsync.fromPromise(cache.match(key), String)
        ).unwrapOr(undefined);
  if (res === undefined) {
    const cover = await fetchCover(url.pathname, fetchSource);
    if (cover.isErr()) {
      return missing();
    }
    const { bytes, type } = cover.value;
    res = new Response(bytes, {
      headers: {
        "cache-control": `public, max-age=${COVER_CACHE_SEC}`,
        "content-length": String(bytes.byteLength),
        "content-security-policy": "default-src 'none'; sandbox",
        "content-type": type,
        "x-content-type-options": "nosniff",
      },
    });
    if (cache !== undefined) {
      await ResultAsync.fromPromise(
        cache.put(key, res.clone()),
        String,
      );
    }
  }
  return head ? new Response(null, { headers: res.headers }) : res;
}
