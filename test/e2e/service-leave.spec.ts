import { expect, test } from "@playwright/test";
import type { APIRequestContext } from "@playwright/test";
import { z } from "zod";
import { draft, join, PAGES, publish, save, unique } from "./service";

const DELETE_PATH = "/api/auth/delete-user";

async function liveSite(person: APIRequestContext, bio: string) {
  const addr = `robin-${unique()}`;
  const docs = await draft(person, bio);
  const work = docs.work.map((post) => ({
    ...post,
    steps: [{ text: "A step", pictures: [] }],
  }));
  expect((await save(person, { ...docs, work }, 0)).status()).toBe(200);
  expect((await publish(person, addr)).status()).toBe(200);
  const { src } = z
    .object({ src: z.string() })
    .parse(docs.profile.avatar);
  return { addr, page: `${PAGES}/${addr}`, src };
}

async function expectHosted(
  person: APIRequestContext,
  { page, src }: Awaited<ReturnType<typeof liveSite>>,
  status: number,
) {
  for (const url of [
    page,
    `${page}/first-post-first`,
    `${page}/about.txt`,
    `${PAGES}${src}`,
  ]) {
    expect((await person.get(url)).status()).toBe(status);
  }
}

test("deletes only a matching account and holds its address", async ({
  browserName: _,
}, info) => {
  test.skip(info.project.name !== "desktop");
  const [person, other] = await Promise.all([join(), join()]);
  try {
    const mine = await liveSite(person, "Paints boats.");
    const theirs = await liveSite(other, "Builds boats.");
    const site = await person.get("/api/site");
    const own = z
      .object({ owner: z.string() })
      .parse(await site.json());
    const attempts: Array<Record<string, string>> = [
      { "x-account": "another-account" },
      {},
    ];
    for (const headers of attempts) {
      const res = await person.post(DELETE_PATH, {
        headers,
        data: {},
      });
      expect(res.status()).toBe(409);
      expect(await res.json()).toHaveProperty("message");
    }
    const still = await person.get("/api/site");
    expect(still.status()).toBe(200);
    expect(await still.json()).toEqual(await site.json());
    await expectHosted(person, mine, 200);
    const res = await person.post(DELETE_PATH, {
      headers: { "x-account": own.owner },
      data: {},
    });
    expect(res.status()).toBe(200);
    expect(await res.json()).toMatchObject({ success: true });
    expect((await person.get("/api/site")).status()).toBe(401);
    await expectHosted(person, mine, 404);
    const taken = await publish(other, mine.addr);
    expect(taken.status()).toBe(409);
    expect(await taken.json()).toEqual({
      message: "Somebody already has this address. Try another one.",
    });
    await expectHosted(other, theirs, 200);
    expect(await (await other.get(theirs.page)).text()).toContain(
      "Builds boats.",
    );
  } finally {
    await Promise.all([person.dispose(), other.dispose()]);
  }
});
