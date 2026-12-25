import { expect, mock, spyOn, test } from "bun:test";
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { MAX_IMAGE_BYTES } from "#boundary/upload.ts";
import { fetchCover, isCoverPath } from "#boundary/video-cover.ts";
import { readPlayer } from "#lib/content/player.ts";
import { workSchema } from "#lib/content/schema.ts";
import { writeCovers } from "#tools/site/covers.ts";

const youtubeCover = "/cover/youtube-Example_-01.jpg";
const vimeoCover = "/cover/vimeo-123456.jpg";
const unlistedCover = "/cover/vimeo-123456-ab882a04fd.jpg";
const picture = readFileSync("static/media/avatar.webp");
const thumbnailUrl = "https://i.vimeocdn.com/video/123456789_1280.jpg";

test("uses one twelve-digit Vimeo limit for share and cover paths", async () => {
  const id = "123456789012";
  const send = mock(() => Promise.resolve(new Response(picture)));
  for (const base of ["vimeo.com", "player.vimeo.com/video"]) {
    const url = `https://${base}/${id}`;
    const path = `/cover/vimeo-${id}.jpg`;
    expect(readPlayer(url)?.cover).toBe(path);
    expect(isCoverPath(path)).toBe(true);
    expect(readPlayer(`${url}3`)).toBeUndefined();
  }
  const path = `/cover/vimeo-${id}3.jpg`;
  expect(isCoverPath(path)).toBe(false);
  expect((await fetchCover(path, send))._unsafeUnwrapErr()).toBe(
    "invalid",
  );
  expect(send).not.toHaveBeenCalled();
});

test("refuses invalid paths before fetching", async () => {
  for (const path of [
    "/cover/spotify-Example_-01.jpg",
    "/cover/youtube-Short.jpg",
    "/cover/vimeo-0.jpg",
    "/cover/vimeo-123456-odd.jpg",
    "/cover/vimeo-123456.png",
    `${vimeoCover}/other`,
  ]) {
    expect(isCoverPath(path)).toBe(false);
    expect((await fetchCover(path))._unsafeUnwrapErr()).toBe("invalid");
  }
  expect(
    [youtubeCover, vimeoCover, unlistedCover].every(isCoverPath),
  ).toBe(true);
});

test("falls back from max resolution on 404", async () => {
  const send = mock((url: string, init: RequestInit) => {
    expect(init.redirect).toBe("error");
    expect(init.signal?.aborted).toBe(false);
    return Promise.resolve(
      url.endsWith("maxresdefault.jpg")
        ? new Response(null, { status: 404 })
        : new Response(picture),
    );
  });
  const cover = (await fetchCover(youtubeCover, send))._unsafeUnwrap();
  expect(cover.type).toBe("image/webp");
  expect(new Uint8Array(cover.bytes)).toEqual(new Uint8Array(picture));
  const prefix = "https://i.ytimg.com/vi/Example_-01/";
  expect(send.mock.calls.map(([url]) => url)).toEqual([
    `${prefix}maxresdefault.jpg`,
    `${prefix}hqdefault.jpg`,
  ]);
  expect(send.mock.calls[0]?.[1].signal).toBe(
    send.mock.calls[1]?.[1].signal,
  );
});

test("refuses non-images, oversize and redirects", async () => {
  const body = new Uint8Array(MAX_IMAGE_BYTES);
  const chunks = new ReadableStream<Uint8Array>({
    start(stream) {
      stream.enqueue(body);
      stream.enqueue(Uint8Array.of(0));
      stream.close();
    },
  });
  for (const res of [
    new Response("<svg/>", {
      headers: { "content-type": "image/jpeg" },
    }),
    new Response(null),
    new Response(chunks),
    new Response(null, {
      headers: { "content-length": String(body.length + 1) },
    }),
    new Response(null, { status: 302 }),
  ]) {
    const send = mock(() => Promise.resolve(res));
    expect((await fetchCover(youtubeCover, send)).isErr()).toBe(true);
    expect(send).toHaveBeenCalledTimes(1);
  }
});

test("resolves recorded public and unlisted Vimeo", async () => {
  const cases: Array<[string, string]> = [
    [vimeoCover, "https://vimeo.com/123456"],
    [unlistedCover, "https://vimeo.com/123456/ab882a04fd"],
  ];
  for (const [path, share] of cases) {
    const send = mock((url: string) =>
      Promise.resolve(
        url === thumbnailUrl
          ? new Response(picture)
          : Response.json({
              type: "video",
              thumbnail_url: thumbnailUrl,
            }),
      ),
    );
    const cover = await fetchCover(path, send);
    expect(cover._unsafeUnwrap().type).toBe("image/webp");
    const oembed = new URL(send.mock.calls[0]?.[0] ?? "");
    expect(oembed.origin + oembed.pathname).toBe(
      "https://vimeo.com/api/oembed.json",
    );
    expect(oembed.searchParams.get("url")).toBe(share);
    expect(oembed.searchParams.get("width")).toBe("1280");
    expect(send.mock.calls[1]?.[0]).toBe(thumbnailUrl);
  }
});

test("refuses Vimeo answers outside its CDN", async () => {
  for (const value of [
    "http://i.vimeocdn.com/photo.jpg",
    "https://i.vimeocdn.com.evil.example/photo.jpg",
    "https://i.vimeocdn.com@evil.example/photo.jpg",
    undefined,
  ]) {
    const send = mock(() =>
      Promise.resolve(Response.json({ thumbnail_url: value })),
    );
    const cover = await fetchCover(vimeoCover, send);
    expect(cover._unsafeUnwrapErr()).toBe("invalid");
    expect(send).toHaveBeenCalledTimes(1);
  }
});

test("writes each cover or warns once", async () => {
  const root = join("node_modules", ".cache");
  await mkdir(root, { recursive: true });
  const pages = await mkdtemp(join(root, "covers-"));
  const warn = spyOn(process.stderr, "write").mockReturnValue(true);
  try {
    const send = mock((url: string) =>
      url.includes("ytimg.com")
        ? Promise.resolve(new Response(picture))
        : Promise.reject(new Error("Offline")),
    );
    const work = [
      "https://youtu.be/Example_-01",
      "https://youtube.com/watch?v=Example_-01",
      "https://vimeo.com/123456",
      "https://vimeo.com/123456",
      "https://soundcloud.com/robin/flight",
    ].map((player, idx) => ({
      ...workSchema.parse({ player }),
      id: `post-${idx}`,
    }));
    await writeCovers(pages, work, send);
    expect(send).toHaveBeenCalledTimes(2);
    expect(await readFile(join(pages, youtubeCover))).toEqual(picture);
    expect(warn.mock.calls).toEqual([
      ['Cover unavailable for "post-2".\n'],
    ]);
    const path = join(pages, youtubeCover);
    await writeCovers(path, work.slice(0, 1), send);
    expect(warn.mock.lastCall).toEqual([
      'Cover unavailable for "post-0".\n',
    ]);
  } finally {
    warn.mockRestore();
    await rm(pages, { force: true, recursive: true });
  }
});
