import { Database } from "bun:sqlite";
import { expect, spyOn, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { Effect, Fiber, Latch, Logger } from "effect";
import { TestClock } from "effect/testing";
import { revokeGrant } from "#boundary/github-grant.ts";
import {
  checkAddressFree,
  holdAddress,
} from "#service/server/held-address.ts";
import { dropFiles, leave } from "#service/server/leave.ts";
import {
  account,
  heldAddress,
  picture,
  site,
  user,
} from "#service/server/schema.ts";

const OWNER = "owner";
const ADDRESS = "robin";

const revoke = () => Promise.resolve(new Response());

async function seedOwner(db: ReturnType<typeof migrate>) {
  await db.insert(user).values({
    id: OWNER,
    name: "Robin",
    email: "robin@example.com",
  });
  await db.insert(site).values({
    id: "one",
    userId: OWNER,
    address: ADDRESS,
    draft: "{}",
    revision: 1,
  });
}

async function seedGithubAccount(db: ReturnType<typeof migrate>) {
  await seedOwner(db);
  await db.insert(account).values({
    id: "connection",
    accountId: "remote",
    providerId: "github",
    userId: OWNER,
    accessToken: "stored",
    updatedAt: new Date(0),
  });
}

function cleanAccount(
  db: ReturnType<typeof migrate>,
  revoke: Parameters<typeof leave>[0]["revoke"],
) {
  return leave(
    {
      db,
      files: {
        list: () => Promise.resolve({ objects: [], truncated: false }),
        delete: () => Promise.resolve(),
      },
      revoke,
    },
    OWNER,
  );
}

function migrate(sql: Database) {
  const dir = new URL("../../src/service/migrations/", import.meta.url);
  const files = readdirSync(dir)
    .filter((el) => el.endsWith(".sql"))
    .sort();
  for (const file of files) {
    sql.exec(readFileSync(new URL(file, dir), "utf8"));
  }
  sql.exec("PRAGMA foreign_keys = ON");
  return drizzle((query, args: Array<unknown>) => {
    const bind = args.map((val) =>
      typeof val === "string" || typeof val === "number" ? val : null,
    );
    return Promise.resolve({ rows: sql.query(query).values(...bind) });
  });
}

test("blocks reuse after deletion until a renewed hold expires", async () => {
  using sql = new Database(":memory:");
  const db = migrate(sql);
  await seedOwner(db);
  await db.insert(heldAddress).values({
    address: "old",
    until: new Date(0),
  });
  const check = (id: string) => checkAddressFree(db, id, ADDRESS);
  const flow = Effect.gen(function* () {
    yield* holdAddress(db, OWNER);
    yield* check("one");
    yield* TestClock.adjust("1 day");
    yield* holdAddress(db, OWNER);
    yield* Effect.sync(() => sql.run("DELETE FROM user"));
    yield* TestClock.adjust("29 days");
    const err = yield* Effect.flip(check("two"));
    expect(err).toMatchObject({ status: 409 });
    yield* TestClock.adjust("1 day");
    yield* check("two");
  });
  await Effect.runPromise(Effect.provide(flow, TestClock.layer()));
  expect(await db.select().from(heldAddress)).toHaveLength(1);
});

test("asks GitHub to end access and continues on failure", async () => {
  using sql = new Database(":memory:");
  const db = migrate(sql);
  await seedGithubAccount(db);
  const seen: Array<string> = [];
  await Effect.runPromise(
    cleanAccount(db, (id) => {
      seen.push(id);
      return Promise.reject(new Error("GitHub is unavailable"));
    }),
  );
  expect(seen).toEqual(["connection"]);
});

test("reports when GitHub keeps our access", async () => {
  using sql = new Database(":memory:");
  const db = migrate(sql);
  await seedGithubAccount(db);
  const lines: Array<string> = [];
  const logger = Logger.make(({ message }) => {
    lines.push(String(message));
  });
  const answers = [
    () => Promise.resolve(new Response(null, { status: 401 })),
    () => Promise.reject(new TypeError("Invalid redirect value")),
    () => Promise.resolve(new Response(null, { status: 204 })),
  ];
  for (const answer of answers) {
    await Effect.runPromise(
      cleanAccount(db, answer).pipe(
        Effect.provide(Logger.layer([logger])),
      ),
    );
  }
  expect(lines).toHaveLength(2);
  expect(lines[0]).toContain("status 401");
  expect(lines[1]).toContain("Invalid redirect value");
});

test("signs a request that ends our GitHub access", async () => {
  const send = spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(null, { status: 204 }),
  );
  try {
    await revokeGrant(
      { clientId: "client", clientSecret: "secret" },
      "token",
      new AbortController().signal,
    );
    const [url, init] = send.mock.lastCall ?? [];
    expect(url).toBe(
      "https://api.github.com/applications/client/grant",
    );
    expect(init).toMatchObject({
      method: "DELETE",
      headers: { authorization: `Basic ${btoa("client:secret")}` },
      body: JSON.stringify({ access_token: "token" }),
    });
  } finally {
    send.mockRestore();
  }
});

test("continues after a five-second GitHub deadline", async () => {
  using sql = new Database(":memory:");
  const db = migrate(sql);
  await seedGithubAccount(db);
  const started = Latch.makeUnsafe();
  let signal: AbortSignal | undefined;
  const work = cleanAccount(db, (_, stop) => {
    signal = stop;
    started.openUnsafe();
    return new Promise((_, reject) => {
      signal?.addEventListener(
        "abort",
        () => reject(new Error("Aborted")),
        { once: true },
      );
    });
  });
  const flow = Effect.gen(function* () {
    const f = yield* Effect.forkChild(work);
    yield* started.await;
    yield* TestClock.adjust("5 seconds");
    yield* Fiber.join(f);
  });
  await Effect.runPromise(Effect.provide(flow, TestClock.layer()));
  expect(signal?.aborted).toBe(true);
});

test("paginates and batches file cleanup within R2 limits", async () => {
  const keys = Array.from({ length: 1001 }, (_, i) => `pages/one/${i}`);
  const media = keys.map((_, i) => `media/${i}`);
  const deleted: Array<Array<string>> = [];
  const files = {
    list: ({ prefix, cursor }) => {
      expect(prefix).toBe("pages/one/");
      if (cursor === undefined) {
        return Promise.resolve({
          objects: keys.slice(0, 1000).map((key) => ({ key })),
          truncated: true,
          cursor: "next",
        });
      }
      expect(cursor).toBe("next");
      return Promise.resolve({
        objects: keys.slice(1000).map((key) => ({ key })),
        truncated: false,
      });
    },
    delete: (batch: Array<string>) => {
      deleted.push(batch);
      return Promise.resolve();
    },
  } satisfies Parameters<typeof dropFiles>[0];
  await Effect.runPromise(dropFiles(files, media, "pages/one/"));
  expect(deleted).toEqual([
    media.slice(0, 1000),
    media.slice(1000),
    keys.slice(0, 1000),
    keys.slice(1000),
  ]);
});

test("removes every file of a person and hides their page", async () => {
  using sql = new Database(":memory:");
  const db = migrate(sql);
  await seedOwner(db);
  await db.update(site).set({ published: "pages/one/live" });
  await db.insert(picture).values({
    name: "boat.webp",
    userId: OWNER,
    size: 1,
  });
  const gone: Array<string> = [];
  const files = {
    list: () =>
      Promise.resolve({
        objects: [{ key: "pages/one/live.html" }],
        truncated: false,
      }),
    delete(keys: Array<string>) {
      gone.push(...keys);
      return Promise.resolve();
    },
  } satisfies Parameters<typeof dropFiles>[0];
  await Effect.runPromise(leave({ db, files, revoke }, OWNER));
  expect(gone).toEqual(["pages/one/live.html", "media/boat.webp"]);
  const [own] = await db.select().from(site);
  expect(own).toMatchObject({ published: null, generation: 1 });
});
