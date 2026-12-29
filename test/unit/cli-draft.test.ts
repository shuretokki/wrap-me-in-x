import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { Effect } from "effect";
import {
  findCliSession,
  readCliDraft,
  saveCliField,
} from "#service/server/cli-draft.ts";
import { maxDraftKb } from "#service/site-draft.ts";

const queuedWriteDelayMs = 25;

function seedDraftStore(
  sql: Database,
  beforeWrite?: () => Promise<void>,
) {
  const dir = new URL("../../src/service/migrations/", import.meta.url);
  for (const file of readdirSync(dir).sort()) {
    if (file.endsWith(".sql")) {
      sql.exec(readFileSync(new URL(file, dir), "utf8"));
    }
  }
  sql.exec(`INSERT INTO user (id, name, email)
    VALUES ('owner', 'Owner', 'owner@example.com');
    INSERT INTO cli_session (id, user_id, token, updated_at, expires_at)
    VALUES ('terminal', 'owner', 'unused', 0, 9999999999999)`);
  return drizzle(async (stmt, args: Array<unknown>) => {
    if (stmt.startsWith('update "site"')) {
      await beforeWrite?.();
    }
    const bind = args.map((val) =>
      typeof val === "string" || typeof val === "number" ? val : null,
    );
    return { rows: sql.query(stmt).values(...bind) };
  });
}

function bioRequest(value: string) {
  const body = JSON.stringify({ field: "bio", value, revision: 1 });
  return new Request("https://studio.example/api/cli/draft", {
    method: "PUT",
    headers: { "content-length": String(Buffer.byteLength(body)) },
    body,
  });
}

test("terminal edits enforce Studio's draft limit", async () => {
  using sql = new Database(":memory:");
  const db = seedDraftStore(sql);
  const base = { profile: { bio: "x" }, padding: "" };
  const limit = maxDraftKb * 1000; // bytes
  base.padding = "x".repeat(limit - JSON.stringify(base).length - 1);
  const draft = JSON.stringify(base);
  sql.run(
    `INSERT INTO site (id, user_id, draft, revision)
     VALUES ('draft', 'owner', ?, 1)`,
    [draft],
  );
  const session = { id: "terminal", userId: "owner" };
  const err = await Effect.runPromise(
    Effect.flip(saveCliField(db, session, bioRequest("界"))),
  );
  expect(err).toMatchObject({ status: 413 });
  const row = sql.query("SELECT revision, draft FROM site");
  expect(row.get()).toEqual({ revision: 1, draft });

  const saved = await Effect.runPromise(
    saveCliField(db, session, bioRequest("é")),
  );
  expect(saved.revision).toBe(2);
  const size = sql.query(
    "SELECT length(cast(draft AS blob)) AS bytes FROM site",
  );
  expect(size.get()).toEqual({ bytes: limit });
});

test("reads drafts through live terminal sessions", async () => {
  using sql = new Database(":memory:");
  const db = seedDraftStore(sql);
  const login = await findCliSession(db, "unused");
  expect(login).toEqual({ id: "terminal", userId: "owner" });
  if (login === undefined) {
    throw new Error("Missing terminal fixture");
  }
  const read = readCliDraft(db, login);
  expect(await Effect.runPromise(read)).toEqual({
    docs: null,
    revision: 0,
  });
  sql.run(`insert into site (id, user_id, draft, revision)
    values ('draft', 'owner', '{"profile":{"bio":"hello"}}', 1)`);
  expect(await Effect.runPromise(read)).toEqual({
    docs: { profile: { bio: "hello" } },
    revision: 1,
  });
  sql.run("update site set draft = 'broken'");
  expect(await Effect.runPromise(read)).toEqual({
    docs: null,
    revision: 1,
  });
  sql.run("update cli_session set expires_at = 0");
  const err = Effect.flip(read);
  expect(await Effect.runPromise(err)).toMatchObject({ status: 401 });
  sql.run("delete from cli_session");
  expect(await Effect.runPromise(err)).toMatchObject({ status: 401 });
});

test("refuses invalid fields and writes behind a saved revision", async () => {
  using sql = new Database(":memory:");
  const db = seedDraftStore(sql);
  const login = { id: "terminal", userId: "owner" };
  const save = (bio: string) =>
    Effect.runPromise(
      Effect.flip(saveCliField(db, login, bioRequest(bio))),
    );
  expect(await save("")).toMatchObject({ status: 400 });
  sql.run(`insert into site (id, user_id, draft, revision)
    values ('draft', 'owner', '{"profile":{}}', 2)`);
  expect(await save("hello")).toMatchObject({ status: 409 });
});

test("refuses writes when access expires before execution", async () => {
  using sql = new Database(":memory:");
  const db = seedDraftStore(sql, async () => {
    await Bun.sleep(queuedWriteDelayMs);
    sql.run(`update cli_session
      set expires_at = unixepoch('subsecond') * 1000 - 1`);
  });
  sql.run(`insert into site (id, user_id, draft, revision)
    values ('draft', 'owner', '{"profile":{}}', 1)`);
  const login = { id: "terminal", userId: "owner" };
  const save = saveCliField(db, login, bioRequest("after"));
  const err = await Effect.runPromise(Effect.flip(save));
  expect(err).toMatchObject({ status: 409 });
  const row = sql.query("select revision, draft from site").get();
  expect(row).toEqual({ revision: 1, draft: '{"profile":{}}' });
});
