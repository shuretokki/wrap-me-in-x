import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { and, eq } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/sqlite-core";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { Effect } from "effect";
import { TestClock } from "effect/testing";
import { reportKind } from "#boundary/api-contract.ts";
import { checkReport, REPORT_MISSING } from "#service/report-form.ts";
import {
  checkPublishingBlock,
  mayPublish,
  runsSetup,
} from "#service/server/owner.ts";
import { submitReport } from "#service/server/report-submission.ts";
import {
  closeReport,
  readReports,
  unblock,
} from "#service/server/reports.ts";
import {
  account,
  block,
  report,
  site,
  user,
} from "#service/server/schema.ts";

const PAGES = "https://pages.example";
const REASON = "This page exposes private information.";
const FORM = {
  address: "robin",
  kind: "privacy",
  details: REASON,
  name: "Visitor",
  email: "visitor@example.com",
  accurate: "on",
} as const;

function migrate(sql: Database) {
  const dir = new URL("../../src/service/migrations/", import.meta.url);
  for (const name of readdirSync(dir)
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    sql.exec(readFileSync(new URL(name, dir), "utf8"));
  }
  sql.exec("PRAGMA foreign_keys = ON");
  const exec = (query: string, args: Array<unknown>) => {
    const bind = args.map((val) =>
      typeof val === "string" || typeof val === "number" ? val : null,
    );
    return { rows: sql.query(query).values(...bind) };
  };
  return drizzle(
    (query, args) => Promise.resolve(exec(query, args)),
    (batch) =>
      Promise.resolve(
        sql.transaction(() =>
          batch.map((item) => exec(item.sql, item.params)),
        )(),
      ),
  );
}

const run = Effect.runPromise;

async function seed(db: ReturnType<typeof migrate>) {
  await db.insert(user).values([
    { id: "a", name: "Robin", email: "a@example.com" },
    { id: "b", name: "Finch", email: "b@example.com" },
  ]);
  await db.insert(site).values([
    {
      id: "one",
      userId: "a",
      address: "robin",
      draft: "{}",
      revision: 1,
      published: "pages/one/live",
    },
    {
      id: "two",
      userId: "b",
      address: "finch",
      draft: "{}",
      revision: 1,
      published: "pages/two/live",
    },
  ]);
  await db.insert(account).values([
    { id: "a1", userId: "a", providerId: "github", accountId: "123" },
    {
      id: "b1",
      userId: "b",
      providerId: "credential",
      accountId: "123",
    },
  ]);
}

const submit = (db: ReturnType<typeof migrate>) =>
  submitReport(db, FORM);

test("enforces the open limit for a live address under concurrent writes", async () => {
  using sql = new Database(":memory:");
  const db = migrate(sql);
  await seed(db);
  const res = await Promise.all(
    Array.from({ length: 22 }, () => run(submit(db))),
  );
  expect(res.filter((val) => val === "saved")).toHaveLength(20);
  expect(res.filter((val) => val === "limited")).toHaveLength(2);
  await db.update(report).set({ closedAt: new Date() });
  expect(await run(submit(db))).toBe("saved");
  await db.update(site).set({ published: null });
  expect(await run(submit(db))).toBe("missing");
});

test("counts closed reports toward the daily limit across addresses", async () => {
  using sql = new Database(":memory:");
  const db = migrate(sql);
  await seed(db);
  sql.exec(`WITH RECURSIVE n(i) AS (
    SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<199
  ) INSERT INTO report (id, address, kind, details, created_at, closed_at)
    SELECT i, 'finch', 'other', 'details', 0, 0 FROM n`);
  const flow = Effect.gen(function* () {
    yield* TestClock.setTime(0);
    const res = yield* Effect.all([submit(db), submit(db)]);
    expect(res).toEqual(["saved", "limited"]);
    yield* TestClock.adjust("24 hours");
    expect(yield* submit(db)).toBe("saved");
  });
  await run(Effect.provide(flow, TestClock.layer()));
});

const EMPTY_FILE_STORE = {
  list: () =>
    Promise.resolve({ objects: [], truncated: false as const }),
  delete: () => Promise.resolve(),
};

test("takes down the original account after an address moves", async () => {
  using sql = new Database(":memory:");
  const db = migrate(sql);
  await seed(db);
  await run(submit(db));
  const {
    reports: [row],
  } = await run(readReports(db));
  expect(row?.live).toBe(true);
  const id = row?.id ?? "";
  await db
    .update(site)
    .set({ address: "tern" })
    .where(eq(site.id, "one"));
  await db
    .update(site)
    .set({ address: "robin" })
    .where(eq(site.id, "two"));
  const removed: Array<string> = [];
  const deps = {
    db,
    owner: "999",
    files: {
      ...EMPTY_FILE_STORE,
      delete(keys: Array<string>) {
        removed.push(...keys);
        return Promise.resolve();
      },
    },
  };
  await run(
    closeReport(deps, { id, outcome: "taken-down", reason: REASON }),
  );
  expect(await db.select().from(site).orderBy(site.id)).toMatchObject([
    { published: null, notice: REASON, generation: 1 },
    { published: "pages/two/live", notice: null },
  ]);
  expect(removed).toEqual([
    "pages/one/live.html",
    "pages/one/live.css",
  ]);
  const out = await run(readReports(db));
  expect(out.reports[0]).toMatchObject({
    outcome: "taken-down",
    live: false,
  });
  expect(out.reports[0]?.closedAt).toBeTypeOf("object");
});

test("guards the final publish update and preserves blocks after deletion", async () => {
  using sql = new Database(":memory:");
  const db = migrate(sql);
  await seed(db);
  await run(submit(db));
  const [row] = await db.select().from(report);
  const id = row?.id ?? "";
  const write = db
    .update(site)
    .set({ published: "pages/one/late" })
    .where(and(eq(site.id, "one"), mayPublish(db, "a")))
    .returning({ id: site.id });
  await run(checkPublishingBlock(db, "a", ""));
  await run(
    closeReport(
      { db, owner: "999", files: EMPTY_FILE_STORE },
      {
        id,
        outcome: "blocked",
        reason: REASON,
      },
    ),
  );
  expect(await write.all()).toEqual([]);
  expect(
    await run(
      Effect.flip(checkPublishingBlock(db, "a", "help@example.com")),
    ),
  ).toMatchObject({
    status: 403,
    message: expect.stringContaining(REASON),
  });
  await db.delete(user).where(eq(user.id, "a"));
  expect(await db.select().from(block)).toMatchObject([
    { githubId: "123" },
  ]);
  expect(await db.select().from(report)).toMatchObject([
    { userId: null },
  ]);
  await run(unblock(db, "123"));
  expect(await db.select().from(block)).toEqual([]);
});

test("matches only the configured GitHub account and protects its site", async () => {
  using sql = new Database(":memory:");
  const db = migrate(sql);
  await seed(db);
  expect(await run(runsSetup(db, "a", "123"))).toBe(true);
  expect(await run(runsSetup(db, "a", ""))).toBe(false);
  expect(await run(runsSetup(db, "b", "123"))).toBe(false);
  await run(submit(db));
  const [row] = await db.select().from(report);
  const id = row?.id ?? "";
  const deps = { db, files: EMPTY_FILE_STORE, owner: "123" };
  expect(
    await run(
      Effect.flip(
        closeReport(deps, {
          id,
          outcome: "taken-down",
          reason: REASON,
        }),
      ),
    ),
  ).toMatchObject({ status: 400 });
  await db.delete(user).where(eq(user.id, "a"));
  expect(
    await run(
      Effect.flip(
        closeReport(deps, {
          id,
          outcome: "blocked",
          reason: REASON,
        }),
      ),
    ),
  ).toMatchObject({
    status: 409,
    message: expect.stringContaining("gone"),
  });
  await run(closeReport(deps, { id, outcome: "dismissed" }));
  expect(await db.select().from(report)).toMatchObject([
    { outcome: "dismissed" },
  ]);
});

test("applies only one of two moderation decisions", async () => {
  using sql = new Database(":memory:");
  const db = migrate(sql);
  await seed(db);
  await run(submit(db));
  const [row] = await db.select().from(report);
  const id = row?.id ?? "";
  const deps = { db, files: EMPTY_FILE_STORE, owner: "999" };
  const res = await Promise.all([
    run(
      Effect.result(
        closeReport(deps, {
          id,
          outcome: "taken-down",
          reason: REASON,
        }),
      ),
    ),
    run(
      Effect.result(
        closeReport(deps, {
          id,
          outcome: "blocked",
          reason: REASON,
        }),
      ),
    ),
  ]);
  expect(res.filter((val) => val._tag === "Success")).toHaveLength(1);
  const out = await run(readReports(db));
  expect(out.blocks).toHaveLength(
    out.reports[0]?.outcome === "blocked" ? 1 : 0,
  );
  expect(
    await db.select().from(site).where(eq(site.id, "one")),
  ).toMatchObject([{ published: null, generation: 1, notice: REASON }]);
});

test.each(["Robin", `${PAGES}/robin`, `${PAGES}/robin/first-post-a1`])(
  "normalizes a report about %s",
  (addr) => {
    const res = checkReport({ ...FORM, address: addr }, PAGES);
    expect(res.submission?.address).toBe("robin");
  },
);

test.each([
  "report",
  "https://other.example/robin",
  `${PAGES}/robin/a/b`,
])("rejects a report address of %s", (addr) => {
  const res = checkReport({ ...FORM, address: addr }, PAGES);
  expect(res.errors?.address).toBe(REPORT_MISSING);
});

test.each(reportKind.options)(
  "checks contact fields for %s",
  (kind) => {
    const { submission, errors } = checkReport(
      { ...FORM, kind, name: "", email: "" },
      PAGES,
    );
    if (kind === "child") {
      expect(submission).toMatchObject({ kind, name: "", email: "" });
    } else {
      expect(errors).toMatchObject({
        name: "Enter your name.",
        email: "Enter your email.",
      });
    }
    expect(checkReport({ ...FORM, kind }, PAGES).submission?.kind).toBe(
      kind,
    );
  },
);

test("checks length, kind, email and accuracy on our server", () => {
  const bad = checkReport(
    {
      ...FORM,
      kind: "unknown",
      details: "short",
      email: "invalid",
      accurate: "",
    },
    PAGES,
  );
  expect(bad.errors).toMatchObject({
    kind: expect.any(String),
    details: expect.any(String),
    email: expect.any(String),
    accurate: expect.any(String),
  });
  expect(
    checkReport({ ...FORM, details: "a".repeat(2001) }, PAGES).errors
      ?.details,
  ).toBe("Write no more than 2000 characters.");
});

test("keeps a report when its account goes", () => {
  const { foreignKeys, indexes } = getTableConfig(report);
  expect(
    foreignKeys.map((key) => [
      key.onDelete,
      key.reference().foreignTable === user,
    ]),
  ).toEqual([["set null", true]]);
  expect(indexes).toHaveLength(2);
});
