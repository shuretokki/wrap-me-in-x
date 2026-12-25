import { expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";
import { serveCover } from "#service/server/video-cover.ts";

const coverUrl = "https://pages.example/cover/youtube-Example_-01.jpg";
const picture = readFileSync("static/media/avatar.webp");
const pictureReply = () => Promise.resolve(new Response(picture));

test("caches valid images by origin and path for an hour", async () => {
  const files = new Map<string, Response>();
  const cache = {
    match: (key: string) => Promise.resolve(files.get(key)?.clone()),
    put: (key: string, res: Response) => {
      files.set(key, res);
      return Promise.resolve();
    },
  };
  const open = () => Promise.resolve(cache);
  const send = mock(pictureReply);
  const first = await serveCover(
    new Request(`${coverUrl}?one`),
    open,
    send,
  );
  expect(first.status).toBe(200);
  expect(first.headers.get("content-type")).toBe("image/webp");
  expect(first.headers.get("cache-control")).toBe(
    "public, max-age=3600",
  );
  expect(first.headers.get("x-content-type-options")).toBe("nosniff");
  expect(Buffer.from(await first.arrayBuffer())).toEqual(picture);
  expect([...files.keys()]).toEqual([coverUrl]);

  const req = new Request(`${coverUrl}?two`, { method: "HEAD" });
  const head = await serveCover(req, open, send);
  expect(head.status).toBe(200);
  expect(head.headers.get("content-length")).toBe(
    String(picture.length),
  );
  expect(await head.text()).toBe("");
  expect(send).toHaveBeenCalledTimes(1);
});

test("refuses other paths, methods and bytes", async () => {
  const cache = {
    match: mock(() => Promise.resolve(undefined)),
    put: mock(() => Promise.resolve()),
  };
  const open = mock(() => Promise.resolve(cache));
  const send = mock(() => Promise.resolve(new Response("<html/>")));
  for (const req of [
    new Request(coverUrl.replace("youtube", "spotify")),
    new Request(coverUrl, { method: "POST" }),
  ]) {
    const res = await serveCover(req, open, send);
    expect(res.status).toBe(404);
  }
  expect(send).not.toHaveBeenCalled();
  expect(open).not.toHaveBeenCalled();
  const res = await serveCover(new Request(coverUrl), open, send);
  expect(res.status).toBe(404);
  expect(cache.put).not.toHaveBeenCalled();
});

test("serves a cover when its cache fails", async () => {
  const cache = {
    match: () => Promise.reject(new Error("Cache unavailable")),
    put: () => Promise.reject(new Error("Cache unavailable")),
  };
  for (const open of [
    () => Promise.resolve(cache),
    () => Promise.reject(new Error("Cache unavailable")),
  ]) {
    const req = new Request(coverUrl);
    const res = await serveCover(req, open, pictureReply);
    expect(res.status).toBe(200);
    expect(Buffer.from(await res.arrayBuffer())).toEqual(picture);
  }
});
