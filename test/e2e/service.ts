import { globSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { expect, request } from "@playwright/test";
import type { APIRequestContext } from "@playwright/test";
import { z } from "zod";

const STATE = fileURLToPath(
  new URL("../../.cloudflare/state", import.meta.url),
);

export const APP = "http://localhost:4177";
export const PAGES = "http://127.0.0.1:4177";
export const PICTURE = readFileSync(
  new URL("../../static/media/avatar.webp", import.meta.url),
);

export const unique = () => crypto.randomUUID().slice(0, 8);

export async function join(name = `Robin ${unique()}`) {
  const person = await request.newContext({
    baseURL: APP,
    extraHTTPHeaders: { origin: APP },
  });
  const res = await person.post("/api/auth/sign-up/email", {
    data: {
      name,
      email: `${unique()}@robin.example`,
      password: crypto.randomUUID(),
    },
  });
  expect(res.status()).toBe(200);
  return person;
}

// matches WRAP_OWNER_GITHUB_ID in our browser test setup.
const OWNER_GITHUB_ID = "42";
const STORE_WAIT_MS = 5000;

export function openServiceDatabase() {
  const [file = ""] = globSync("**/d1/**/*.sqlite", {
    cwd: STATE,
    exclude: (path) => path.includes("metadata"),
  });
  const db = new DatabaseSync(`${STATE}/${file}`);
  db.exec(`pragma busy_timeout = ${STORE_WAIT_MS}`);
  return db;
}

/**
 * Sign up a person and connect our setup owner's GitHub account.
 *
 * @returns Request context with this owner's session.
 */
export async function joinOwner() {
  const person = await join();
  const res = await person.get("/api/auth/get-session");
  const { user } = z
    .object({ user: z.object({ id: z.string() }) })
    .parse(await res.json());
  const db = openServiceDatabase();
  db.prepare(
    `insert into account
      (id, account_id, provider_id, user_id, created_at, updated_at)
      values (?, ?, 'github', ?, 0, 0)`,
  ).run(crypto.randomUUID(), OWNER_GITHUB_ID, user.id);
  db.close();
  return person;
}

export const upload = (person: APIRequestContext, data: Buffer) =>
  person.post("/api/pictures", {
    data,
    headers: { "content-type": "application/octet-stream" },
  });

export async function draft(person: APIRequestContext, bio: string) {
  const res = await upload(person, PICTURE);
  expect(res.status()).toBe(200);
  const picture: unknown = await res.json();
  return {
    look: { light: { accent: "#7a1fa2" }, icons: "lucide" },
    profile: {
      name: "Robin Example",
      handle: "robin",
      bio,
      banner: picture,
      avatar: picture,
    },
    work: [
      {
        id: "first",
        title: "First post",
        pictures: [picture],
        links: [],
        credits: [],
      },
    ],
  };
}

export const save = (
  person: APIRequestContext,
  docs: unknown,
  revision: number,
) => person.put("/api/site", { data: { docs, revision } });
export const publish = (person: APIRequestContext, address: string) =>
  person.post("/api/site/publish", { data: { address } });
