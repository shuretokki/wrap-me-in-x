import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { Effect } from "effect";
import { TestClock } from "effect/testing";
import { clean } from "#service/server/clean.ts";

const DAY_MS = 86_400_000;
const CLEANUP_TIME_MS = 2 * DAY_MS;
const REPORT_AGE_MS = 180 * DAY_MS;
const OLD_UPLOAD_AT = new Date(CLEANUP_TIME_MS - DAY_MS - 1);
const R2_MAX_BATCH_KEYS = 1000;
const D1_MAX_PARAMETERS = 100;

function setup(sql: Database, fail?: (query: string) => boolean) {
  const dir = new URL("../../src/service/migrations/", import.meta.url);
  const migrations = readdirSync(dir)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  for (const file of migrations) {
    sql.exec(readFileSync(new URL(file, dir), "utf8"));
  }
  return drizzle((query, args: Array<unknown>) => {
    if (args.length > D1_MAX_PARAMETERS || fail?.(query) === true) {
      return Promise.reject(new Error("Database unavailable"));
    }
    const bind = args.map((val) =>
      typeof val === "string" || typeof val === "number" ? val : null,
    );
    return Promise.resolve({ rows: sql.query(query).values(...bind) });
  });
}

function seedOwner(sql: Database) {
  sql.exec(`
    INSERT INTO user (id, name, email) VALUES ('a', 'A', 'a@example.com');
    INSERT INTO site (id, user_id, draft, revision, published)
    VALUES ('one', 'a', '{}', 1, 'pages/one/live');
    INSERT INTO picture (name, user_id, size) VALUES ('own.webp', 'a', 1);
  `);
}

function bucket(keys: Array<{ key: string; uploaded: Date }> = []) {
  const deleted: Array<Array<string>> = [];
  const listed: Array<[string, string | undefined]> = [];
  const files = {
    list({ prefix, cursor }) {
      listed.push([prefix, cursor]);
      const names = keys.filter(({ key }) => key.startsWith(prefix));
      const pos = Number(cursor ?? 0);
      const next = pos + R2_MAX_BATCH_KEYS;
      const objects = names.slice(pos, next);
      if (names.length > next) {
        return Promise.resolve({
          objects,
          truncated: true,
          cursor: String(next),
        });
      }
      return Promise.resolve({ objects, truncated: false });
    },
    delete(batch) {
      expect(batch.length).toBeLessThanOrEqual(R2_MAX_BATCH_KEYS);
      deleted.push(batch);
      return Promise.resolve();
    },
  } satisfies Parameters<typeof clean>[1];
  return { files, listed, deleted };
}

function run<A, E>(work: Effect.Effect<A, E>) {
  return Effect.runPromise(
    TestClock.setTime(CLEANUP_TIME_MS).pipe(
      Effect.andThen(work),
      Effect.provide(TestClock.layer()),
    ),
  );
}

test("cleans expired rows at their retention boundaries", async () => {
  using sql = new Database(":memory:");
  const db = setup(sql);
  seedOwner(sql);
  for (const delta of [-1, 0, 1]) {
    const at = CLEANUP_TIME_MS + delta;
    const id = String(delta);
    sql.run(
      `INSERT INTO session (id, expires_at, token, updated_at, user_id)
       VALUES (?, ?, ?, ?, 'a')`,
      [id, at, id, CLEANUP_TIME_MS],
    );
    sql.run(
      `INSERT INTO verification (id, identifier, value, expires_at)
       VALUES (?, 'id', 'value', ?)`,
      [id, at],
    );
    sql.run(
      `INSERT INTO cli_session (id, expires_at, token, updated_at, user_id)
       VALUES (?, ?, ?, ?, 'a')`,
      [id, at, id, CLEANUP_TIME_MS],
    );
    sql.run(
      `INSERT INTO device_code (id, device_code, user_code, expires_at, status)
       VALUES (?, ?, ?, ?, 'pending')`,
      [id, id, id, at],
    );
    sql.run("INSERT INTO rate_limit VALUES (?, ?, 1, ?)", [
      id,
      id,
      at - DAY_MS,
    ]);
    sql.run("INSERT INTO held_address VALUES (?, ?)", [id, at]);
    sql.run(
      `INSERT INTO report (id, address, kind, details, created_at, closed_at)
       VALUES (?, 'robin', 'other', 'details', 0, ?)`,
      [id, at - REPORT_AGE_MS],
    );
  }
  sql.run(`INSERT INTO report (id, address, kind, details, created_at)
     VALUES ('open', 'robin', 'other', 'details', 0)`);
  sql.run(`INSERT INTO visit (site_id, day, visits) VALUES
    ('one', '1969-12-04', 1), ('one', '1969-12-05', 2),
    ('one', '1970-01-03', 3)`);
  expect(await run(clean(db, bucket().files))).toEqual({
    sessions: { deleted: 1, failed: 0 },
    cliSessions: { deleted: 1, failed: 0 },
    deviceCodes: { deleted: 1, failed: 0 },
    verifications: { deleted: 1, failed: 0 },
    rateLimits: { deleted: 1, failed: 0 },
    addressHolds: { deleted: 2, failed: 0 },
    reports: { deleted: 2, failed: 0 },
    visits: { deleted: 1, failed: 0 },
    pages: { deleted: 0, failed: 0 },
    pictures: { deleted: 0, failed: 0 },
  });
  expect(
    sql.query("SELECT id FROM session ORDER BY id").values(),
  ).toEqual([["0"], ["1"]]);
  expect(
    sql.query("SELECT id FROM verification ORDER BY id").values(),
  ).toEqual([["0"], ["1"]]);
  expect(
    sql.query("SELECT id FROM rate_limit ORDER BY id").values(),
  ).toEqual([["0"], ["1"]]);
  expect(
    sql.query("SELECT address FROM held_address").values(),
  ).toEqual([["1"]]);
  expect(
    sql.query("SELECT id FROM report ORDER BY id").values(),
  ).toEqual([["1"], ["open"]]);
  expect(
    sql.query("SELECT day FROM visit ORDER BY day").values(),
  ).toEqual([["1969-12-05"], ["1970-01-03"]]);
});

test("keeps all live objects and gives new orphans a day", async () => {
  using sql = new Database(":memory:");
  const db = setup(sql);
  seedOwner(sql);
  const keep = [
    "pages/one/live.html",
    "pages/one/live.css",
    "pages/one/live/thread.html",
    "media/own.webp",
    "_app/release/entry.js",
    "pages/one/unrecognized",
  ];
  const drop = [
    "pages/one/live-other.html",
    "pages/one/old.css",
    "pages/gone/live/thread.html",
    "media/orphan.webp",
  ];
  const { files, deleted } = bucket([
    ...[...keep, ...drop].map((key) => ({
      key,
      uploaded: OLD_UPLOAD_AT,
    })),
    {
      key: "pages/one/new.html",
      uploaded: new Date(CLEANUP_TIME_MS - DAY_MS + 1),
    },
    {
      key: "media/exact.webp",
      uploaded: new Date(CLEANUP_TIME_MS - DAY_MS),
    },
    {
      key: "media/new.webp",
      uploaded: new Date(CLEANUP_TIME_MS - DAY_MS + 1),
    },
    {
      key: "pages/one/exact.css",
      uploaded: new Date(CLEANUP_TIME_MS - DAY_MS),
    },
  ]);
  const counts = await run(clean(db, files));
  expect(deleted.flat()).toEqual(drop);
  expect(counts.pages).toEqual({ deleted: 3, failed: 0 });
  expect(counts.pictures).toEqual({ deleted: 1, failed: 0 });
});

test.each([99, 100, 101, 999, 1000, 1001])(
  "cleans %i distinct names per prefix within D1 and R2 limits",
  async (size) => {
    using sql = new Database(":memory:");
    const db = setup(sql);
    const keys = Array.from({ length: size }, (_, i) => [
      `pages/one/${i}.html`,
      `media/${i}.webp`,
    ]).flat();
    const { files, listed, deleted } = bucket(
      keys.map((key) => ({ key, uploaded: OLD_UPLOAD_AT })),
    );
    const counts = await run(clean(db, files));
    expect(deleted.flat().sort()).toEqual(keys.sort());
    expect(listed).toHaveLength(size > R2_MAX_BATCH_KEYS ? 4 : 2);
    expect(counts.pages.deleted).toBe(size);
    expect(counts.pictures.deleted).toBe(size);
  },
);

test.each(["site", "picture"])(
  "keeps files when reading %s fails and cleans unrelated data",
  async (table) => {
    using sql = new Database(":memory:");
    const db = setup(sql, (query) => query.includes(`from "${table}"`));
    const page = "pages/one/old.html";
    const pic = "media/orphan.webp";
    const { files, deleted } = bucket([
      { key: page, uploaded: OLD_UPLOAD_AT },
      { key: pic, uploaded: OLD_UPLOAD_AT },
    ]);
    const err = await run(Effect.flip(clean(db, files)));
    const failed = table === "site" ? "pages" : "pictures";
    expect(err.counts[failed]).toEqual({ deleted: 0, failed: 1 });
    expect(deleted.flat()).toEqual([table === "site" ? pic : page]);
  },
);

test("finishes later steps after a database write or R2 delete fails", async () => {
  using sql = new Database(":memory:");
  const db = setup(sql, (query) =>
    query.startsWith('delete from "session"'),
  );
  sql.run("INSERT INTO held_address VALUES ('gone', 0)");
  const media = "media/orphan.webp";
  const { files, deleted } = bucket([
    { key: "pages/one/old.html", uploaded: OLD_UPLOAD_AT },
    { key: media, uploaded: OLD_UPLOAD_AT },
  ]);
  const failure = await run(
    Effect.flip(
      clean(db, {
        ...files,
        delete(keys) {
          if (keys.some((key) => key.startsWith("pages/"))) {
            return Promise.reject(new Error("File store unavailable"));
          }
          return files.delete(keys);
        },
      }),
    ),
  );
  expect(failure.counts).toMatchObject({
    sessions: { deleted: 0, failed: 1 },
    addressHolds: { deleted: 1, failed: 0 },
    pages: { deleted: 0, failed: 1 },
    pictures: { deleted: 1, failed: 0 },
  });
  expect(deleted.flat()).toEqual([media]);
});

test("reports completed deletions if a later R2 page cannot load", async () => {
  using sql = new Database(":memory:");
  const db = setup(sql);
  const keys = Array.from(
    { length: R2_MAX_BATCH_KEYS + 1 },
    (_, i) => ({
      key: `pages/one/${i}.html`,
      uploaded: OLD_UPLOAD_AT,
    }),
  );
  const { files, deleted } = bucket(keys);
  const failure = await run(
    Effect.flip(
      clean(db, {
        ...files,
        list(opts) {
          if (opts.cursor !== undefined) {
            return Promise.reject(new Error("Page unavailable"));
          }
          return files.list(opts);
        },
      }),
    ),
  );
  expect(failure.counts["pages"]).toEqual({
    deleted: R2_MAX_BATCH_KEYS,
    failed: 1,
  });
  expect(deleted).toEqual([
    keys.slice(0, R2_MAX_BATCH_KEYS).map(({ key }) => key),
  ]);
});
