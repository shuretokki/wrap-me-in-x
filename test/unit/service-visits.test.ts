import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { getTableConfig } from "drizzle-orm/sqlite-core";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { Effect } from "effect";
import { TestClock } from "effect/testing";
import { site, visit } from "#service/server/schema.ts";
import {
  countVisit,
  isVisit,
  readVisits,
} from "#service/server/visits.ts";

const ORIGIN = "https://pages.example";
const BROWSER_AGENT =
  "Mozilla/5.0 (Windows NT 6.1) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/41.0.2228.0 Safari/537.36";
const DAY_END_MS = Date.parse("2026-12-01T23:59:59.999Z");

test.each<[string, RequestInit, boolean]>([
  ["direct", {}, true],
  ["HEAD", { method: "HEAD" }, false],
  ["POST", { method: "POST" }, false],
  ["sec-purpose", { headers: { "sec-purpose": "prefetch;x" } }, false],
  ["purpose", { headers: { purpose: "PREFETCH" } }, false],
  ["document", { headers: { "sec-fetch-dest": "document" } }, true],
  ["script", { headers: { "sec-fetch-dest": "script" } }, false],
  ["empty destination", { headers: { "sec-fetch-dest": "" } }, false],
  ["empty agent", { headers: { "user-agent": "" } }, false],
  ["bot", { headers: { "user-agent": "Googlebot/2.1" } }, false],
  ["profile", { headers: { referer: `${ORIGIN}/robin` } }, false],
  [
    "thread",
    { headers: { referer: `${ORIGIN}/robin/boat-ab` } },
    false,
  ],
  ["another site", { headers: { referer: `${ORIGIN}/robin-2` } }, true],
  [
    "other origin",
    { headers: { referer: "http://pages.example/robin" } },
    true,
  ],
  ["malformed", { headers: { referer: "/robin" } }, true],
])("qualifies a %s request when eligible", (_, init, count) => {
  const headers = new Headers(init.headers);
  if (!headers.has("user-agent")) {
    headers.set("user-agent", BROWSER_AGENT);
  }
  const req = new Request(`${ORIGIN}/robin/paint-cd`, {
    ...init,
    headers,
  });
  expect(isVisit(req, "robin")).toBe(count);
});

test("ignores a request without a user agent", () => {
  const req = new Request(`${ORIGIN}/robin`);
  expect(isVisit(req, "robin")).toBe(false);
});

test("keys daily totals by site and UTC date", () => {
  const { primaryKeys, foreignKeys } = getTableConfig(visit);
  expect(primaryKeys.map(({ columns }) => columns)).toEqual([
    [visit.siteId, visit.day],
  ]);
  expect(
    foreignKeys.map((key) => key.reference().foreignTable),
  ).toEqual([site]);
  expect(foreignKeys.map((key) => key.onDelete)).toEqual(["cascade"]);
});

function setup(sql: Database) {
  const dir = new URL("../../src/service/migrations/", import.meta.url);
  for (const file of readdirSync(dir).sort()) {
    if (file.endsWith(".sql")) {
      sql.exec(readFileSync(new URL(file, dir), "utf8"));
    }
  }
  sql.exec(`
    PRAGMA foreign_keys = ON;
    INSERT INTO user (id, name, email)
    VALUES ('a', 'A', 'a@example.com'), ('b', 'B', 'b@example.com');
    INSERT INTO site (id, user_id, draft, revision)
    VALUES ('one', 'a', '{}', 1), ('two', 'b', '{}', 1);
  `);
  return drizzle((query, args: Array<unknown>, method) => {
    const bind = args.map((val) =>
      typeof val === "string" || typeof val === "number" ? val : null,
    );
    const rows = sql.query(query).values(...bind);
    return Promise.resolve({
      rows: method === "get" ? (rows[0] ?? []) : rows,
    });
  });
}

function run<A, E>(work: Effect.Effect<A, E>, at = DAY_END_MS) {
  return Effect.runPromise(
    TestClock.setTime(at).pipe(
      Effect.andThen(work),
      Effect.provide(TestClock.layer()),
    ),
  );
}

test("increments once per call across a UTC midnight", async () => {
  using sql = new Database(":memory:");
  const db = setup(sql);
  await Promise.all([
    run(countVisit(db, "one")),
    run(countVisit(db, "one")),
  ]);
  await run(countVisit(db, "one"), DAY_END_MS + 1);
  expect(
    sql.query("SELECT day, visits FROM visit ORDER BY day").values(),
  ).toEqual([
    ["2026-12-01", 2],
    ["2026-12-02", 1],
  ]);
  sql.run("DELETE FROM user WHERE id = 'a'");
  expect(await run(readVisits(db, "one"))).toEqual({
    week: 0,
    month: 0,
  });
});

test("sums fixed UTC windows for one site", async () => {
  using sql = new Database(":memory:");
  const db = setup(sql);
  expect(await run(readVisits(db, "one"))).toEqual({
    week: 0,
    month: 0,
  });
  sql.exec(`
    INSERT INTO visit (site_id, day, visits) VALUES
      ('one', '2026-11-01', 100), ('one', '2026-11-02', 1),
      ('one', '2026-11-24', 2), ('one', '2026-11-25', 4),
      ('one', '2026-12-01', 8), ('one', '2026-12-02', 100),
      ('two', '2026-12-01', 200);
  `);
  expect(await run(readVisits(db, "one"))).toEqual({
    week: 12,
    month: 15,
  });
});
