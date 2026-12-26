import { afterEach, expect, spyOn, test } from "bun:test";
import { memoryAdapter } from "better-auth/adapters/memory";
import { betterAuth } from "better-auth/minimal";
import { z } from "zod";
import { refuseStranger } from "#service/server/tester.ts";

const ORIGIN = "https://studio.example";
const OWNER_ID = 42;
const STRANGER_ID = 4242;

const started = z.object({ url: z.url() });
const github = spyOn(globalThis, "fetch");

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
        callbackURL: "/studio",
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
  expect(to).toBe("/studio");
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
  expect(to).toBe("/studio");
  expect(people.user).toHaveLength(1);
});

test("refuses a password in a test version", () => {
  const source = { method: "email", action: "create-user" } as const;
  expect(refuseStranger("42", source)?.error).toBe("test_version");
});
