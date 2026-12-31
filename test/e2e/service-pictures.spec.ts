import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { z } from "zod";
import {
  APP,
  draft,
  join,
  openServiceDatabase,
  PAGES,
  PICTURE,
  publish,
  save,
  unique,
  upload,
} from "./service";

const BANNER = readFileSync(
  new URL("../../static/media/banner.webp", import.meta.url),
);
const kept = z.object({ src: z.string() });
const uploaded = kept.extend({ width: z.number(), height: z.number() });

test.beforeEach(({ browserName: _ }, info) => {
  test.skip(
    !["desktop", "narrow-touch"].includes(info.project.name),
    "Our server answers every browser alike.",
  );
});

test("renews timers only when a draft is saved", async () => {
  const person = await join();
  const db = openServiceDatabase();
  try {
    const docs = await draft(person, "Paints boats.");
    const pic = uploaded.parse(docs.profile.banner);
    const name = pic.src.slice("/media/".length);
    const mark = db.prepare(
      "UPDATE picture SET unused_since = 1 WHERE name = ?",
    );
    const read = db.prepare(
      "SELECT unused_since FROM picture WHERE name = ?",
    );
    const since = () => read.get(name)?.["unused_since"];
    const missing = {
      ...docs,
      profile: {
        ...docs.profile,
        banner: { ...pic, src: `/media/${"0".repeat(64)}.webp` },
      },
    };

    for (const rev of [0, 1]) {
      mark.run(name);
      expect((await save(person, missing, rev)).status()).toBe(400);
      expect(since()).toBe(1);
      expect((await save(person, docs, rev)).status()).toBe(200);
      expect(since()).toBeNull();

      mark.run(name);
      expect((await save(person, docs, rev)).status()).toBe(409);
      expect(since()).toBe(1);
    }
  } finally {
    db.close();
    await person.dispose();
  }
});

test("keeps a picture public through its last published use", async () => {
  const person = await join();
  const visitor = await join();
  try {
    const docs = await draft(person, "Paints boats.");
    const sendBanner = async () => {
      const res = await upload(person, BANNER);
      expect(res.status()).toBe(200);
      return uploaded.parse(await res.json());
    };
    const [pic, copy] = await Promise.all([sendBanner(), sendBanner()]);
    expect(copy).toEqual(pic);

    const saveUses = async (
      rev: number,
      post: boolean,
      reply: boolean,
    ) => {
      const work = docs.work.map((entry) => ({
        ...entry,
        pictures: post ? [pic] : entry.pictures,
        steps: [{ text: "A reply", pictures: reply ? [pic] : [] }],
      }));
      const res = await save(person, { ...docs, work }, rev);
      expect(res.status()).toBe(200);
    };
    const address = `robin-${unique()}`;
    const visit = () => visitor.get(`${PAGES}${pic.src}`);

    await saveUses(0, true, true);
    expect((await visit()).status()).toBe(404);
    expect((await publish(person, address)).status()).toBe(200);
    const live = await visit();
    expect(live.status()).toBe(200);
    expect(live.headers()["cache-control"]).toBe("private, no-store");

    await saveUses(1, false, true);
    expect((await publish(person, address)).status()).toBe(200);
    expect((await visit()).status()).toBe(200);

    await saveUses(2, false, false);
    expect((await visit()).status()).toBe(200);
    expect((await publish(person, address)).status()).toBe(200);
    expect((await visit()).status()).toBe(404);
    expect((await visitor.get(`${APP}${pic.src}`)).status()).toBe(404);
    const own = await person.get(pic.src);
    expect(own.status()).toBe(200);
    expect(own.headers()["cache-control"]).toBe("private, no-store");
  } finally {
    await Promise.all([person.dispose(), visitor.dispose()]);
  }
});

test("shows a picture to others only while a page shows it", async () => {
  const [person, other] = [await join(), await join()];
  const srcOf = async (data: Buffer) =>
    kept.parse(await (await upload(person, data)).json()).src;
  const [used, spare] = [await srcOf(PICTURE), await srcOf(BANNER)];
  const status = async (origin: string, src: string, who = other) =>
    (await who.get(`${origin}${src}`)).status();

  const mine = await person.get(used);
  expect(mine.status()).toBe(200);
  expect(mine.headers()["cache-control"]).toBe("private, no-store");
  expect(await status(APP, used)).toBe(404);
  expect(await status(PAGES, used)).toBe(404);
  expect(await status(PAGES, used, person)).toBe(404);

  await save(person, await draft(person, "Paints boats."), 0);
  expect(await status(PAGES, used)).toBe(404);
  const address = `robin-${unique()}`;
  expect((await publish(person, address)).status()).toBe(200);
  expect(await status(PAGES, used)).toBe(200);
  expect(await status(PAGES, spare)).toBe(404);
  expect(await status(APP, used)).toBe(404);

  await person.delete("/api/site/publish");
  expect(await status(PAGES, used)).toBe(404);
  expect(await status(APP, used, person)).toBe(200);
});
