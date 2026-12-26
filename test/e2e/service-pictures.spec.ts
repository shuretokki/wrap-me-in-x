import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { z } from "zod";
import {
  APP,
  draft,
  join,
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

test.beforeEach(({ browserName: _ }, info) => {
  test.skip(
    info.project.name !== "desktop",
    "Our server answers every browser alike.",
  );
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
