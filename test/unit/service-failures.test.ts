import { expect, spyOn, test } from "bun:test";
import { DrizzleQueryError } from "drizzle-orm/errors";
import { getTableConfig } from "drizzle-orm/sqlite-core";
import { Effect } from "effect";
import { z } from "zod";
import content from "#content/profile.json";
import type { Profile } from "#lib/content/schema.ts";
import {
  answer,
  ask,
  readJson,
  Refusal,
} from "#service/server/failures.ts";
import {
  account,
  github,
  picture,
  session,
  site,
  user,
  verification,
} from "#service/server/schema.ts";
import {
  GITHUB_OUTAGE_MESSAGE,
  readDocs,
  readPublishDocs,
} from "#service/server/site-docs.ts";

const URL = "https://studio.example/api/site";
const body = z.object({ revision: z.int() });

function send(text: string, size = text.length, maxKb = 1) {
  const req = new Request(URL, {
    method: "PUT",
    body: text,
    headers: { "content-length": String(size) },
  });
  return answer(readJson(req, body, maxKb));
}

async function read(res: Response) {
  const doc: unknown = await res.json();
  return doc;
}

const draft = (profile: Pick<Profile, "github" | "githubTab">) =>
  JSON.stringify({
    look: {},
    work: [],
    profile: { ...content, ...profile },
  });

test("answers a complete request with its data", async () => {
  const res = await send('{"revision":2}');
  expect(res.status).toBe(200);
  expect(await read(res)).toEqual({ revision: 2 });
});

test("explains a broken and an oversized request", async () => {
  const cut = await send('{"revision":');
  expect(cut.status).toBe(400);
  expect(await read(cut)).toEqual({
    message: "This request is not complete.",
  });
  const big = await send("{}", 5000);
  expect(big.status).toBe(413);
  expect(await read(big)).toEqual({ message: "This is too large." });
});

test("reports storage failures without query details", async () => {
  const marker = "private-profile-marker";
  const stderr = spyOn(process.stderr, "write").mockReturnValue(true);
  const consoleError = spyOn(console, "error").mockImplementation(
    () => {},
  );
  const consoleWarn = spyOn(console, "warn").mockImplementation(
    () => {},
  );
  const consoleLog = spyOn(console, "log").mockImplementation(() => {});
  try {
    const query = new DrizzleQueryError(
      `update site set draft = ? /* ${marker} */`,
      [marker],
      new Error(marker),
    );
    const res = await answer(ask(() => Promise.reject(query)));
    expect(res.status).toBe(503);
    expect(await res.text()).not.toContain(marker);
    expect(stderr.mock.calls).toEqual([["storage.request_failed\n"]]);
    expect(consoleError.mock.calls).toEqual([]);
    expect(consoleWarn.mock.calls).toEqual([]);
    expect(consoleLog.mock.calls).toEqual([]);
  } finally {
    stderr.mockRestore();
    consoleError.mockRestore();
    consoleWarn.mockRestore();
    consoleLog.mockRestore();
  }
});

test("names what to fix in a broken draft", async () => {
  const res = await answer(readDocs("{oops"));
  expect(res.status).toBe(400);
  expect(await res.text()).toContain("Your saved draft needs a fix");
});

test("publishes without GitHub, and waits during an outage", async () => {
  const lost = Effect.succeed({ state: "unavailable" } as const);
  const plain = await answer(readPublishDocs(draft({}), lost));
  expect(plain.status).toBe(200);
  const tab = draft({ github: "Robin", githubTab: { shown: true } });
  const res = await answer(readPublishDocs(tab, lost));
  expect(res.status).toBe(503);
  expect(await read(res)).toEqual({ message: GITHUB_OUTAGE_MESSAGE });
  const refused = Effect.fail(
    new Refusal({ status: 401, message: "Sign in first." }),
  );
  expect((await answer(refused)).status).toBe(401);
});

test("removes everything a person stored with their account", () => {
  for (const table of [session, account, github, site, picture]) {
    const { foreignKeys } = getTableConfig(table);
    const owners = foreignKeys.map((key) => {
      expect(key.onDelete).toBe("cascade");
      return getTableConfig(key.reference().foreignTable).name;
    });
    expect(owners).toContain("user");
  }
});

test("allows a site without a known published revision", () => {
  expect(site.publishedRevision.name).toBe("published_revision");
  expect(site.publishedRevision.notNull).toBe(false);
});

test("stamps an account row whenever it changes", () => {
  for (const table of [user, session, account, verification]) {
    const stamp = getTableConfig(table).columns.find(
      (col) => col.name === "updated_at",
    );
    expect(stamp?.onUpdateFn?.()).toBeInstanceOf(Date);
  }
});
