import { expect, request } from "@playwright/test";
import type { APIRequestContext } from "@playwright/test";
import { readFileSync } from "node:fs";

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
