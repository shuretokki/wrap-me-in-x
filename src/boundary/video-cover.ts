import { err, errAsync, ok, ResultAsync } from "neverthrow";
import type { Result } from "neverthrow";
import { z } from "zod";
import { parseJson } from "#boundary/json.ts";
import { checkUpload, MAX_IMAGE_BYTES } from "#boundary/upload.ts";
import { VIMEO_ID_PATTERN } from "#lib/content/player.ts";

const COVER_FETCH_TIMEOUT_MS = 5000;
const MAX_OEMBED_BYTES = 64_000;
const VIMEO_THUMBNAIL_PREFIX = "https://i.vimeocdn.com/";

const YOUTUBE_COVER_PATH = /^\/cover\/youtube-([\w-]{11})\.jpg$/u;
const VIMEO_COVER_PATH =
  /^\/cover\/vimeo-([1-9]\d*)(?:-([a-fA-F\d]{10}))?\.jpg$/u;
const vimeoThumbnailSchema = z.object({
  thumbnail_url: z.string().startsWith(VIMEO_THUMBNAIL_PREFIX),
});

type Failure = "missing" | "invalid" | "unavailable";
type FetchCover = (url: string, init: RequestInit) => Promise<Response>;

interface Cover {
  bytes: ArrayBuffer;
  type: string;
}

export function isCoverPath(path: string) {
  return (
    YOUTUBE_COVER_PATH.test(path) ||
    VIMEO_ID_PATTERN.test(VIMEO_COVER_PATH.exec(path)?.[1] ?? "")
  );
}

async function read(
  res: Response,
  limit: number,
): Promise<Result<ArrayBuffer, Failure>> {
  const size = Number(res.headers.get("content-length"));
  if (res.status !== 200 || size > limit) {
    await res.body?.cancel();
    return err(res.status === 404 ? "missing" : "unavailable");
  }
  if (res.body === null) {
    return err("invalid");
  }
  let bytes = 0;
  const limitBody = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      bytes += chunk.byteLength;
      if (bytes > limit) {
        controller.error(
          new Error("Cover response exceeds its limit."),
        );
        return;
      }
      controller.enqueue(chunk);
    },
  });
  const body = res.body.pipeThrough(limitBody);
  return ok(await new Response(body).arrayBuffer());
}

function image(bytes: ArrayBuffer): Result<Cover, Failure> {
  return checkUpload(new Uint8Array(bytes))
    .map(({ type }) => ({ bytes, type }))
    .mapErr(() => "invalid");
}

/**
 * Fetch a video cover within one deadline for all requests.
 *
 * @param path - Same-origin cover path, including its extension.
 * @param fetchSource - Function that sends requests to video services.
 * @returns Image bytes and media type, or a missing, invalid or
 * unavailable cover error.
 */
export function fetchCover(
  path: string,
  fetchSource: FetchCover = fetch,
): ResultAsync<Cover, Failure> {
  const signal = AbortSignal.timeout(COVER_FETCH_TIMEOUT_MS);
  const get = (url: string, limit = MAX_IMAGE_BYTES) =>
    ResultAsync.fromPromise(
      fetchSource(url, { signal, redirect: "error" }).then((res) =>
        read(res, limit),
      ),
      (): Failure => "unavailable",
    ).andThen((res) => res);
  const video = YOUTUBE_COVER_PATH.exec(path)?.[1];
  if (video !== undefined) {
    const base = `https://i.ytimg.com/vi/${video}`;
    return get(`${base}/maxresdefault.jpg`)
      .orElse((cause) =>
        cause === "missing" ? get(`${base}/hqdefault.jpg`) : err(cause),
      )
      .andThen(image);
  }
  const [, id, hash] = VIMEO_COVER_PATH.exec(path) ?? [];
  if (id === undefined || !VIMEO_ID_PATTERN.test(id)) {
    return errAsync("invalid");
  }
  const oembed = new URL("https://vimeo.com/api/oembed.json");
  const part = hash === undefined ? id : `${id}/${hash}`;
  oembed.searchParams.set("url", `https://vimeo.com/${part}`);
  oembed.searchParams.set("width", "1280");
  return get(oembed.href, MAX_OEMBED_BYTES)
    .andThen((bytes) => {
      const json = new TextDecoder().decode(bytes);
      return parseJson(json, vimeoThumbnailSchema).mapErr(
        (): Failure => "invalid",
      );
    })
    .andThen(({ thumbnail_url }) => get(thumbnail_url))
    .andThen(image);
}
