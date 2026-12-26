import { expect, request, test } from "@playwright/test";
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
import { openSection } from "./studio-settings";

test.beforeEach(({ browserName: _ }, info) => {
  test.skip(
    info.project.name !== "desktop",
    "Our server answers every browser alike.",
  );
});

test("publishes a saved page and takes it down", async ({ page }) => {
  const person = await join();
  const address = `robin-${unique()}`;
  const docs = await draft(person, "Paints </script><b>boats</b>.");
  expect((await save(person, docs, 0)).status()).toBe(200);
  expect((await page.goto(`${PAGES}/${address}`))?.status()).toBe(404);

  const res = await publish(person, address);
  expect(await res.json()).toEqual({ url: `${PAGES}/${address}` });
  const problems: Array<string> = [];
  page.on("pageerror", (err) => problems.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      problems.push(msg.text());
    }
  });
  const live = await page.goto(`${PAGES}/${address}`);
  expect(live?.status()).toBe(200);
  expect(live?.headers()["content-security-policy"]).toContain(
    "script-src",
  );
  expect(live?.headers()["content-security-policy"]).not.toContain(
    "api.github.com",
  );
  await expect(page.locator(".bio")).toHaveText(
    "Paints </script><b>boats</b>.",
  );
  await expect(page).toHaveTitle("Robin Example · Portfolio");
  await expect(
    page.locator('meta[property="og:image:type"]'),
  ).toHaveAttribute("content", "image/webp");
  const tag = page.locator('head script[type="application/ld+json"]');
  const json = await tag.textContent();
  expect(json).not.toContain("<");
  expect(JSON.parse(json ?? "null")).toMatchObject({
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: "Robin Example",
      description: "Paints </script><b>boats</b>.",
      image: expect.stringMatching(/\/media\//),
    },
  });
  // tabs answer only when scripts of a stored page run.
  await page.getByRole("tab", { name: "Media" }).click();
  await expect(
    page.getByRole("tab", { name: "Media" }),
  ).toHaveAttribute("aria-selected", "true");
  const accent = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue(
      "--color-accent",
    ),
  );
  expect(accent).toContain("#7a1fa2");
  expect(problems).toEqual([]);

  expect((await person.delete("/api/site/publish")).status()).toBe(200);
  expect((await page.goto(`${PAGES}/${address}`))?.status()).toBe(404);
});

test("keeps a live page until its owner publishes again", async () => {
  const person = await join();
  const address = `robin-${unique()}`;
  await save(person, await draft(person, "First words."), 0);
  await publish(person, address);
  await save(person, await draft(person, "Second words."), 1);
  const visit = async () =>
    (await person.get(`${PAGES}/${address}`)).text();
  expect(await visit()).toContain("First words.");
  await publish(person, address);
  expect(await visit()).toContain("Second words.");
});

test("crawl files list hosted pages, threads and summaries", async () => {
  const ctx = await join();
  const addr = `robin-${unique()}`;
  const docs = await draft(ctx, "First words.");
  const work = docs.work.map((post) => ({
    ...post,
    steps: [{ text: "A step", pictures: [] }],
  }));
  const page = `${PAGES}/${addr}`;
  const about = `${page}/about.txt`;
  const map = async () =>
    (await ctx.get(`${PAGES}/sitemap.xml`)).text();
  expect((await ctx.get(about)).status()).toBe(404);
  expect((await save(ctx, { ...docs, work }, 0)).ok()).toBe(true);
  expect((await publish(ctx, addr)).ok()).toBe(true);
  const rules = await ctx.get(`${PAGES}/robots.txt`);
  expect(rules.headers()["cache-control"]).toBe("public, max-age=3600");
  expect(await rules.text()).toContain(
    "Disallow: /\nAllow: /*/about.txt$\n",
  );
  const urls = await map();
  const link = `${page}/first-post-first`;
  for (const url of [page, link]) {
    expect(urls).toContain(`<loc>${url}</loc>`);
    const res = await ctx.get(url);
    expect(res.ok()).toBe(true);
    expect(res.headers()["content-usage"]).toBe("train-ai=n");
  }
  expect(urls).toContain(`<loc>${about}</loc>`);
  const res = await ctx.get(about);
  expect(res.ok()).toBe(true);
  expect(res.headers()["content-usage"]).toBe("train-ai=y");
  expect(await res.text()).toBe(
    `Robin Example\n\nFirst words.\n\n${page}\n`,
  );
  const head = await ctx.head(about);
  expect(head.ok()).toBe(true);
  expect(head.headers()["content-usage"]).toBe("train-ai=y");
  expect(await head.text()).toBe("");
  expect((await ctx.delete("/api/site/publish")).ok()).toBe(true);
  expect((await ctx.get(about)).status()).toBe(404);
  expect((await ctx.head(about)).status()).toBe(404);
  expect(await map()).not.toContain(`<loc>${page}`);
  await ctx.dispose();
});

test("uses pin order in hosted Work, Media and viewer", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const owner = await join();
  const slug = `robin-${unique()}`;
  const docs = await draft(owner, "Designs and builds boats.");
  const work = docs.work.flatMap((entry) => [
    { ...entry, role: "Illustration" },
    { ...entry, id: "second", title: "Second post" },
    {
      ...entry,
      id: "third",
      title: "Third post",
      pinned: true,
      role: "Design and code",
      result: "Used by 2,000 people",
      credits: [{ label: "Client", value: "Robin" }],
    },
  ]);
  expect((await save(owner, { ...docs, work }, 0)).status()).toBe(200);
  expect((await publish(owner, slug)).ok()).toBe(true);
  await page.goto(`${PAGES}/${slug}`);

  const posts = page.getByRole("article");
  await expect(posts.getByRole("heading")).toHaveText([
    "Third post",
    "First post",
    "Second post",
  ]);
  const pin = posts.getByText("Pinned", { exact: true });
  await expect(pin).toHaveCount(1);
  await expect(posts.first().getByText("Pinned")).toBeVisible();
  await expect(pin.locator("svg")).toBeAttached();
  await expect(posts.first().locator("dl dt")).toHaveText([
    "Role",
    "Result",
  ]);
  await expect(posts.first().locator("dl dd")).toHaveText([
    "Design and code",
    "Used by 2,000 people",
  ]);
  await expect(posts.nth(1).locator("dt")).toHaveText("Role");
  await expect(posts.nth(1).locator("dd")).toHaveText("Illustration");
  await expect(posts.last().locator("dl")).toHaveCount(0);

  await page.getByRole("tab", { name: "Media" }).click();
  const media = page.getByRole("tabpanel", { name: "Media" });
  const tiles = media.getByRole("button", { name: /^Open / });
  await expect(tiles).toHaveCount(3);
  await expect(tiles.first()).toHaveAccessibleName("Open Third post");
  await expect(tiles.nth(1)).toHaveAccessibleName("Open First post");
  await expect(tiles.last()).toHaveAccessibleName("Open Second post");
  await tiles.first().click();
  const view = page.getByRole("dialog", { name: "Third post" });
  await expect(view.getByText("Design and code")).toBeVisible();
  await expect(view.getByText("Used by 2,000 people")).toBeVisible();
  await expect(view.getByText("Client: Robin")).toBeVisible();
  await expect(view).toHaveCSS("opacity", "1");
  await page.keyboard.press("ArrowDown");
  const next = page.getByRole("dialog", { name: "First post" });
  await expect(next).toBeVisible();
});

test("refuses a save from a window that is behind", async () => {
  const person = await join();
  const docs = await draft(person, "One.");
  expect((await save(person, docs, 0)).status()).toBe(200);
  expect((await save(person, docs, 0)).status()).toBe(409);
  expect((await save(person, docs, 1)).status()).toBe(200);
});

test("keeps people out of each other's sites", async () => {
  const [owner, other] = await Promise.all([join(), join()]);
  const address = `robin-${unique()}`;
  const docs = await draft(owner, "Mine.");
  await save(owner, docs, 0);
  await publish(owner, address);
  // pictures of somebody else cannot enter a site.
  expect((await save(other, docs, 0)).status()).toBe(400);
  await save(other, await draft(other, "Theirs."), 0);
  expect((await publish(other, address)).status()).toBe(409);
  await other.delete("/api/site/publish");
  const res = await other.get(`${PAGES}/${address}`);
  expect(await res.text()).toContain("Mine.");
});

test("asks who somebody is before it answers", async () => {
  const guest = await request.newContext({
    baseURL: APP,
    extraHTTPHeaders: { origin: APP },
  });
  expect((await guest.get("/api/site")).status()).toBe(401);
  expect((await guest.get("/api/github")).status()).toBe(401);
  expect((await save(guest, {}, 0)).status()).toBe(401);
  expect((await publish(guest, "robin")).status()).toBe(401);
  expect((await upload(guest, PICTURE)).status()).toBe(401);
});

test("drops forged GitHub settings before publishing", async ({
  page,
}) => {
  const person = await join();
  const address = `robin-${unique()}`;
  const live = `${PAGES}/${address}`;
  const docs = await draft(person, "Paints boats.");
  const github = "someone-else";
  const profile = {
    ...docs.profile,
    github,
    githubTab: { shown: true },
  };
  const saved = await save(person, { ...docs, profile }, 0);
  expect(saved.status()).toBe(200);
  const own = await person.get("/api/site");
  expect(await own.json()).toMatchObject({
    github: { state: "none" },
    docs,
  });
  expect(await own.text()).not.toContain(github);
  expect(await own.text()).not.toContain('"githubTab"');
  expect((await person.get("/api/github")).status()).toBe(404);
  expect((await person.get(`${live}/github.json`)).status()).toBe(404);
  expect((await publish(person, address)).status()).toBe(200);
  expect((await page.goto(live))?.status()).toBe(200);
  const tab = page.getByRole("tab", { name: "GitHub" });
  await expect(tab).toHaveCount(0);
  expect((await person.get(`${live}/github.json`)).status()).toBe(404);
});

test("keeps GitHub token endpoints off our HTTP routes", async () => {
  const person = await join();
  for (const path of ["get-access-token", "refresh-token"]) {
    const res = await person.post(`/api/auth/${path}`, {
      data: { accountId: "unused" },
    });
    expect(res.status()).toBe(404);
  }
});

test("asks a studio guest to connect by signing in", async ({
  page,
}) => {
  await page.route("**/api/auth/sign-in/social", (route) =>
    route.fulfill({ json: { url: `${APP}/studio?signing-in` } }),
  );
  await page.goto(`${APP}/studio`);
  await openSection(page, "Site", "Connections");
  await expect(
    page.getByRole("switch", { name: "GitHub tab" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Connect GitHub" }).click();
  await expect(page).toHaveURL(`${APP}/studio?signing-in`);
});

test("refuses requests from other sites", async () => {
  const person = await join();
  const res = await person.delete("/api/site/publish", {
    headers: { origin: PAGES },
  });
  expect(res.status()).toBe(403);
  expect((await person.get(`${PAGES}/api/site`)).status()).toBe(404);
  const cookies = (await person.storageState()).cookies;
  expect(cookies.length).toBeGreaterThan(0);
  expect(cookies.every(({ httpOnly }) => httpOnly)).toBe(true);
});

test("refuses files that are no pictures", async () => {
  const person = await join();
  const svg = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>");
  expect((await upload(person, svg)).status()).toBe(400);
  const large = Buffer.alloc(5_000_001);
  expect((await upload(person, large)).status()).toBe(413);
});

test("keeps a live address when a new one is taken", async () => {
  const [owner, other] = await Promise.all([join(), join()]);
  const [first, taken] = [`robin-${unique()}`, `robin-${unique()}`];
  await save(owner, await draft(owner, "Mine."), 0);
  await save(other, await draft(other, "Theirs."), 0);
  await publish(owner, first);
  await publish(other, taken);
  expect((await publish(owner, taken)).status()).toBe(409);
  const read = async (address: string) =>
    (await owner.get(`${PAGES}/${address}`)).text();
  expect(await read(first)).toContain("Mine.");
  expect(await read(taken)).toContain("Theirs.");
  // a free address moves this page, and lets go of its old one.
  const next = `robin-${unique()}`;
  expect((await publish(owner, next)).status()).toBe(200);
  expect(await read(next)).toContain("Mine.");
  expect((await owner.get(`${PAGES}/${first}`)).status()).toBe(404);
});

test("leaves hidden words out of a page", async () => {
  const person = await join();
  const address = `robin-${unique()}`;
  const docs = await draft(person, "Paints boats.");
  const profile = {
    ...docs.profile,
    footer: { hidden: true, title: "Secret footer" },
    action: { hidden: true, url: "https://secret.example/" },
    contact: ["secret@robin.example", "+62 812 0000 0000"],
  };
  await save(person, { ...docs, profile }, 0);
  await publish(person, address);
  const html = await (await person.get(`${PAGES}/${address}`)).text();
  expect(html).toContain("Paints boats.");
  expect(html).not.toMatch(/secret|0000 0000/i);
});

test("refuses an old window that shows another account", async () => {
  const person = await join();
  const res = await person.delete("/api/site/publish", {
    headers: { "x-account": "somebody-else" },
  });
  expect(res.status()).toBe(409);
});

test("refuses documents that are too large", async () => {
  const person = await join();
  const docs = await draft(person, "a".repeat(600_000));
  expect((await save(person, docs, 0)).status()).toBe(413);
});

test("takes one picture from two windows at once", async () => {
  const person = await join();
  const all = await Promise.all(
    Array.from({ length: 4 }, () => upload(person, PICTURE)),
  );
  expect(all.map((res) => res.status())).toEqual([200, 200, 200, 200]);
});

test("sends a page name on our studio address to its page", async () => {
  const guest = await request.newContext();
  try {
    const res = await guest.get(`${APP}/robin-example`, {
      maxRedirects: 0,
    });
    expect(res.status()).toBe(302);
    expect(res.headers()["location"]).toBe(`${PAGES}/robin-example`);
  } finally {
    await guest.dispose();
  }
});
