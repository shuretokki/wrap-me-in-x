import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { Effect } from "effect";
import { err, ok } from "neverthrow";
import type { Result } from "neverthrow";
import profile from "../../content/profile.json";
import type { GithubRepo } from "../../src/boundary/github";
import type { CalendarFailure } from "../../src/boundary/github-calendar";
import type { GithubSnapshot } from "../../src/boundary/github-snapshot";
import { githubReader } from "../../src/service/server/github";
import type { GithubConnection } from "../../src/service/server/github";
import { github, site } from "../../src/service/server/schema";
import { readPublishDocs } from "../../src/service/server/site-docs";

const MIGRATIONS_DIR = new URL(
  "../../src/service/migrations/",
  import.meta.url,
);
const OWNER = "owner";
const calendar = { total: 1, days: [1], from: "2026-12-01" };
const robin = {
  login: "Robin",
  calendar,
  counts: { followers: 3, following: 2 },
  projects: { repos: [], limited: false },
  events: [
    {
      kind: "push",
      id: "one",
      date: "2026-12-01T00:00:00Z",
      repo: "Robin/nest",
    },
  ],
} satisfies GithubSnapshot<GithubRepo>;
const known = {
  state: "known",
  login: robin.login,
  snapshot: robin,
} satisfies GithubConnection;
type Reply = Result<GithubSnapshot<GithubRepo>, CalendarFailure>;
const unavailable = (): Promise<Reply> =>
  Promise.resolve(err("unavailable"));

function fixture(sql: Database, afterRead?: () => Promise<void>) {
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((el) => el.endsWith(".sql"))
    .sort();
  for (const file of files) {
    sql.exec(readFileSync(new URL(file, MIGRATIONS_DIR), "utf8"));
  }
  sql.exec("PRAGMA foreign_keys = ON");
  sql.run("INSERT INTO user (id, name, email) VALUES (?, ?, ?)", [
    OWNER,
    "Robin",
    "robin@example.com",
  ]);
  const db = drizzle((query, args: Array<unknown>) => {
    const bind = args.map((val) =>
      typeof val === "string" || typeof val === "number" ? val : null,
    );
    const rows = sql.query(query).values(...bind);
    return query.startsWith("select") && afterRead !== undefined
      ? afterRead().then(() => ({ rows }))
      : Promise.resolve({ rows });
  });
  return {
    db,
    connect() {
      sql.run(
        `INSERT INTO account (id, account_id, provider_id, user_id,
          updated_at) VALUES (?, ?, ?, ?, ?)`,
        ["local", "remote", "github", OWNER, 0],
      );
    },
    seed() {
      return db
        .insert(github)
        .values({
          userId: OWNER,
          accountId: "local",
          login: robin.login,
          snapshot: JSON.stringify(robin),
          readAt: new Date(0),
        })
        .returning()
        .all();
    },
  };
}

test("separates absent, unavailable and known identities", async () => {
  using sql = new Database(":memory:");
  const { db, connect, seed } = fixture(sql);
  let calls = 0;
  const read = githubReader(
    () => db,
    () => {
      calls += 1;
      return unavailable();
    },
  );
  const lookup = (visitor = false) =>
    Effect.runPromise(read(OWNER, visitor));
  expect(await lookup()).toEqual({ state: "none" });
  connect();
  expect(await lookup(true)).toEqual({ state: "unavailable" });
  expect(calls).toBe(0);
  expect(await lookup()).toEqual({ state: "unavailable" });
  expect(await lookup()).toEqual({ state: "unavailable" });
  expect(calls).toBe(1);
  await db.delete(github).returning().all();
  await seed();
  expect(await lookup()).toEqual(known);
  expect(await lookup()).toEqual(known);
  expect(calls).toBe(2);
});

test("returns identity when its snapshot is missing", async () => {
  using sql = new Database(":memory:");
  const { db, connect } = fixture(sql);
  connect();
  await db
    .insert(github)
    .values({
      userId: OWNER,
      accountId: "local",
      login: "Robin",
      readAt: new Date(),
    })
    .returning()
    .all();
  const read = githubReader(() => db, unavailable);
  expect(await Effect.runPromise(read(OWNER))).toEqual({
    state: "known",
    login: "Robin",
    snapshot: undefined,
  });
});

test("shares one complete refresh with owner and visitor", async () => {
  using sql = new Database(":memory:");
  const { db, connect } = fixture(sql);
  connect();
  let calls = 0;
  const read = githubReader(
    () => db,
    () => {
      calls += 1;
      return Promise.resolve(ok(robin));
    },
  );
  expect(await Effect.runPromise(read(OWNER))).toEqual(known);
  expect(await Effect.runPromise(read(OWNER, true))).toEqual(known);
  expect(calls).toBe(1);
});

test("lets only one reader claim the same stale row", async () => {
  using sql = new Database(":memory:");
  const both = Promise.withResolvers<void>();
  let reads = 0;
  const { db, connect, seed } = fixture(sql, () => {
    reads += 1;
    if (reads === 2) {
      both.resolve();
    }
    return both.promise;
  });
  connect();
  await seed();
  const reply = Promise.withResolvers<Reply>();
  let calls = 0;
  const read = githubReader(
    () => db,
    (userId, accountId) => {
      expect([userId, accountId]).toEqual([OWNER, "local"]);
      calls += 1;
      return reply.promise;
    },
  );
  const first = Effect.runPromise(read(OWNER));
  const other = Effect.runPromise(read(OWNER, true));
  try {
    expect(await Promise.race([first, other])).toEqual(known);
    expect(calls).toBe(1);
  } finally {
    reply.resolve(ok({ ...robin, login: "Finch" }));
  }
  const all = await Promise.all([first, other]);
  const finch = { ...robin, login: "Finch" };
  expect(all).toContainEqual({
    ...known,
    login: finch.login,
    snapshot: finch,
  });
});

test("keeps a later success after an early failure", async () => {
  using sql = new Database(":memory:");
  const { db, connect, seed } = fixture(sql);
  connect();
  await seed();
  const start = Promise.withResolvers<void>();
  const reply = Promise.withResolvers<Reply>();
  const slow = githubReader(
    () => db,
    () => {
      start.resolve();
      return reply.promise;
    },
  );
  const old = Effect.runPromise(slow(OWNER));
  await start.promise;
  await db
    .update(github)
    .set({ readAt: new Date(0) })
    .returning()
    .all();
  const fresh = { ...robin, login: "Finch" };
  const read = githubReader(
    () => db,
    () => Promise.resolve(ok(fresh)),
  );
  const want = { ...known, login: fresh.login, snapshot: fresh };
  expect(await Effect.runPromise(read(OWNER))).toEqual(want);
  const saved = await db.select().from(github).all();
  reply.resolve(err("unavailable"));
  expect(await old).toEqual(want);
  expect(await db.select().from(github).all()).toEqual(saved);
});

test("deletes a cached row when GitHub refuses its token", async () => {
  using sql = new Database(":memory:");
  const { db, connect, seed } = fixture(sql);
  connect();
  await seed();
  const read = githubReader(
    () => db,
    () => Promise.resolve(err("refused")),
  );
  const res = await Effect.runPromise(read(OWNER, true));
  expect(res).toEqual({ state: "none" });
  expect(await db.select().from(github).all()).toEqual([]);
});

test("keeps a saved answer when a request breaks", async () => {
  using sql = new Database(":memory:");
  const { db, connect, seed } = fixture(sql);
  connect();
  await seed();
  const read = githubReader(
    () => db,
    () => Promise.reject(new Error("no session")),
  );
  expect(await Effect.runPromise(read(OWNER))).toEqual(known);
});

test("drops a forged login from a stored draft", async () => {
  using sql = new Database(":memory:");
  const { db } = fixture(sql);
  const doc = {
    look: {},
    work: [],
    profile: {
      ...profile,
      github: "Finch",
      githubTab: { shown: true },
    },
  };
  await db
    .insert(site)
    .values({
      id: "draft",
      userId: OWNER,
      revision: 1,
      draft: JSON.stringify(doc),
    })
    .returning()
    .all();
  const [row] = await db
    .select()
    .from(site)
    .where(eq(site.userId, OWNER))
    .all();
  const draft = row?.draft ?? "";
  const checked = await Effect.runPromise(
    readPublishDocs(draft, Effect.succeed(known)),
  );
  expect(checked.profile).not.toHaveProperty("github");
  expect(checked.profile).not.toHaveProperty("githubTab");
  const outage = readPublishDocs(
    draft,
    Effect.succeed({ state: "unavailable" }),
  );
  const message =
    "GitHub does not answer right now. Try again in a few minutes.";
  expect(await Effect.runPromise(Effect.result(outage))).toMatchObject({
    _tag: "Failure",
    failure: { status: 503, message },
  });
});
