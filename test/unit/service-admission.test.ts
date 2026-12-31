import { afterAll, afterEach, expect, spyOn, test } from "bun:test";
import type { ValidateUserInfoSource } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { betterAuth } from "better-auth/minimal";
import { z } from "zod";
import {
  refuseNewcomer,
  refuseStranger,
} from "#service/server/admission.ts";

const ORIGIN = "https://studio.example";
const OWNER_ID = 42;
const STRANGER_ID = 4242;

const started = z.object({ url: z.url() });
const github = spyOn(globalThis, "fetch");

afterAll(() => github.mockRestore());
afterEach(() => {
  github.mockReset();
});

function answerAs(id: number) {
  const profile = { id, login: "robin", email: "robin@example.com" };
  const emails = [
    { email: profile.email, primary: true, verified: true },
  ];
  github.mockImplementation(
    Object.assign(
      (input: string | URL | Request) => {
        const { url } = new Request(input);
        if (url.includes("access_token")) {
          return Promise.resolve(
            Response.json({ access_token: "a", token_type: "bearer" }),
          );
        }
        return Promise.resolve(
          Response.json(url.endsWith("/emails") ? emails : profile),
        );
      },
      { preconnect: () => undefined },
    ),
  );
}

async function signInAs(id: number, testerId: string) {
  answerAs(id);
  const people = {
    user: [],
    account: [],
    session: [],
    verification: [],
  };
  const auth = betterAuth({
    baseURL: ORIGIN,
    secret: "only-for-this-test-and-long-enough-1",
    database: memoryAdapter(people),
    socialProviders: { github: { clientId: "a", clientSecret: "b" } },
    user: {
      validateUserInfo: ({ source }) =>
        refuseStranger(testerId, source),
    },
  });
  const first = await auth.handler(
    new Request(`${ORIGIN}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN },
      body: JSON.stringify({
        provider: "github",
        callbackURL: "/home",
      }),
    }),
  );
  const { url } = started.parse(await first.json());
  const state = new URL(url).searchParams.get("state") ?? "";
  const cookie = first.headers
    .getSetCookie()
    .map((line) => line.split(";", 1)[0])
    .join("; ");
  const back = await auth.handler(
    new Request(
      `${ORIGIN}/api/auth/callback/github?code=c&state=${state}`,
      { headers: { cookie } },
    ),
  );
  return { to: back.headers.get("location"), people };
}

test("lets one person into a test version", async () => {
  const { to, people } = await signInAs(OWNER_ID, String(OWNER_ID));
  expect(to).toBe("/home");
  expect(people.user).toHaveLength(1);
});

test("keeps everybody else out of a test version", async () => {
  const { to, people } = await signInAs(STRANGER_ID, String(OWNER_ID));
  expect(to).toContain("error=test_version");
  expect(people).toEqual({
    user: [],
    account: [],
    session: [],
    verification: [],
  });
});

test("lets everybody into a public version", async () => {
  const { to, people } = await signInAs(STRANGER_ID, "");
  expect(to).toBe("/home");
  expect(people.user).toHaveLength(1);
});

test("refuses a password in a test version", () => {
  const source = { method: "email", action: "create-user" } as const;
  expect(refuseStranger("42", source)?.error).toBe("test_version");
});

const DAY_MS = 86_400_000;

function joining(profile: { created_at?: string }) {
  const source: ValidateUserInfoSource = {
    action: "create-user",
    method: "oauth",
    oauth: { providerId: "github", profile },
  };
  return source;
}

const aged = (days: number) =>
  joining({
    created_at: new Date(Date.now() - days * DAY_MS).toISOString(),
  });
const joined = (people: number) => (time: Date) => {
  expect(Date.now() - time.getTime()).toBeCloseTo(DAY_MS, -3);
  return Promise.resolve(people);
};

test("asks for a GitHub account of 30 days", async () => {
  expect(await refuseNewcomer(aged(31), joined(0))).toBeUndefined();
  for (const source of [aged(29), joining({})]) {
    const res = await refuseNewcomer(source, joined(0));
    expect(res?.error).toBe("young_account");
  }
});

test("admits 50 new people in one day", async () => {
  expect(await refuseNewcomer(aged(400), joined(49))).toBeUndefined();
  const res = await refuseNewcomer(aged(400), joined(50));
  expect(res?.error).toBe("full_today");
});

test("lets people with an account in on a full day", async () => {
  const source = { ...aged(1), action: "sign-in" as const };
  const res = await refuseNewcomer(source, joined(1000));
  expect(res).toBeUndefined();
});
