import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import {
  generateSQLiteDrizzleJson,
  generateSQLiteMigration,
} from "drizzle-kit/api";
import { z } from "zod";
import { parseJson } from "#boundary/json.ts";
import {
  account,
  block,
  cliSession,
  deviceCode,
  github,
  heldAddress,
  picture,
  rateLimit,
  report,
  session,
  site,
  user,
  verification,
  visit,
} from "#service/server/schema.ts";

const migrationDirectory = new URL(
  "../../src/service/migrations/",
  import.meta.url,
);
const journalSchema = z.object({
  entries: z.array(z.object({ idx: z.number(), tag: z.string() })),
});
const snapshotSchema = z.object({
  id: z.string(),
  prevId: z.string(),
  version: z.literal("6"),
  dialect: z.literal("sqlite"),
  tables: z.record(z.string(), z.unknown()),
});
const tablesBeforeCli = {
  account,
  block,
  github,
  heldAddress,
  picture,
  rateLimit,
  report,
  session,
  site,
  user,
  verification,
  visit,
};
const serviceTables = { ...tablesBeforeCli, cliSession, deviceCode };
const normalizeSql = (text: string) =>
  text.replaceAll(/\s+/gu, " ").trim();

function snapshot(idx: number) {
  const file = `meta/${String(idx).padStart(4, "0")}_snapshot.json`;
  const text = readFileSync(new URL(file, migrationDirectory), "utf8");
  return parseJson(text, snapshotSchema)._unsafeUnwrap();
}

function readJournal() {
  const file = new URL("meta/_journal.json", migrationDirectory);
  const text = readFileSync(file, "utf8");
  return parseJson(text, journalSchema)._unsafeUnwrap().entries;
}

test("migration journal tracks each SQL file and its snapshot", () => {
  const journal = readJournal();
  const files = readdirSync(migrationDirectory)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  expect(journal.map(({ tag }) => `${tag}.sql`)).toEqual(files);
  for (const { idx } of journal.slice(1)) {
    expect(snapshot(idx).prevId).toBe(snapshot(idx - 1).id);
  }
});

test("latest migration snapshot produces no new SQL", async () => {
  const idx = readJournal().at(-1)?.idx;
  if (idx === undefined) {
    throw new Error("Missing migration journal entry.");
  }
  const prev = snapshot(idx);
  const next = await generateSQLiteDrizzleJson(
    serviceTables,
    prev.prevId,
  );
  const want = parseJson(
    JSON.stringify(next),
    snapshotSchema,
  )._unsafeUnwrap();
  expect(prev).toEqual({ ...want, id: prev.id });
});

test("migration 0007 SQL matches its snapshot", async () => {
  const file = new URL("0007_cli_sign_in.sql", migrationDirectory);
  const sql = readFileSync(file, "utf8");
  const prev = await generateSQLiteDrizzleJson(tablesBeforeCli);
  const next = await generateSQLiteDrizzleJson(serviceTables, prev.id);
  const statements = await generateSQLiteMigration(prev, next);
  expect(statements.map(normalizeSql)).toEqual(
    sql
      .split("--> statement-breakpoint")
      .map(normalizeSql)
      .filter(Boolean),
  );
});
