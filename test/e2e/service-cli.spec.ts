import { expect, request, test } from "@playwright/test";
import type { APIRequestContext } from "@playwright/test";
import { z } from "zod";
import {
  cliAuthPath,
  cliClientId,
  cliDraftPath,
  cliPicturePath,
  cliReleasePath,
  cliSessionPath,
  cliToken,
  cliTokenPrefix,
  deviceGrant,
} from "#boundary/cli.ts";
import { send } from "#tools/cli/studio.ts";
import {
  APP,
  draft,
  join,
  openServiceDatabase,
  save,
  PICTURE,
  unique,
} from "./service";

const codePath = `${cliAuthPath}/device/code`;
const tokenPath = `${cliAuthPath}/device/token`;
const codeResponse = z.object({
  device_code: z.string(),
  user_code: z.string(),
  expires_in: z.number(),
});
const tokenResponse = z.object({
  access_token: cliToken,
  expires_in: z.number(),
});
const errorResponse = z.object({ error: z.string() });
const sessionLifetimeMs = 30 * 24 * 60 * 60 * 1000;
const sessionDates = z.object({ created: z.number(), end: z.number() });
const loopbackHttpKey = "WRAP_CLI_ALLOW_LOOPBACK_HTTP";

test.beforeEach(({ browserName }, info) => {
  test.skip(browserName !== "chromium", "Needs mobile emulation");
  test.skip(info.project.name !== "desktop", "Shared rate limit");
});

async function terminal() {
  const bytes = crypto.getRandomValues(new Uint8Array(3));
  return request.newContext({
    baseURL: APP,
    extraHTTPHeaders: { "cf-connecting-ip": `10.${bytes.join(".")}` },
  });
}

async function newCode(cli: APIRequestContext) {
  const data = { client_id: cliClientId };
  const res = await cli.post(codePath, { data });
  expect(res.status()).toBe(200);
  const code = codeResponse.parse(await res.json());
  expect(code.expires_in).toBe(300);
  return code;
}

function redeem(cli: APIRequestContext, code: string) {
  return cli.post(tokenPath, {
    data: {
      client_id: cliClientId,
      device_code: code,
      grant_type: deviceGrant,
    },
  });
}

async function decide(
  person: APIRequestContext,
  code: string,
  decision: "approved" | "denied",
) {
  const res = await person.get("/api/auth/get-session");
  const { user } = z
    .object({ user: z.object({ id: z.string() }) })
    .parse(await res.json());
  const form = { owner: user.id, code, decision };
  return person.post("/device?/decide", { form });
}

async function refuseOutsideDraft(
  cli: APIRequestContext,
  token: string,
) {
  const routes: Array<readonly [string, string]> = [
    ["POST", "/api/auth/delete-user"],
    ["POST", "/api/auth/revoke-session"],
    ["POST", "/api/auth/revoke-sessions"],
    ["POST", "/api/auth/device/approve"],
    ["POST", "/api/cli/auth/device/approve"],
    ["POST", "/device"],
    ["POST", "/api/site/publish"],
    ["POST", "/api/pictures"],
    ["GET", "/api/moderation"],
    ["GET", "/api/github"],
    ["GET", "/admin"],
    ["POST", "/report"],
    ["GET", "/media/private.jpg"],
    ["GET", "/account"],
  ];
  const cookie = { cookie: `better-auth.session_token=${token}` };
  const bearer = { authorization: `Bearer ${token}` };
  for (const [verb, path] of routes) {
    for (const headers of [bearer, cookie]) {
      const res = await cli.fetch(path, {
        method: verb,
        headers,
        maxRedirects: 0,
      });
      expect(res.status(), `${verb} ${path}`).toBe(403);
    }
  }
  const denied = await cli.get(cliDraftPath, { headers: cookie });
  expect(denied.status()).toBe(403);
}

test("phone approval grants and revokes draft access", async ({
  browser,
}) => {
  const person = await join();
  const stranger = await join();
  const cli = await terminal();
  const ctx = await browser.newContext({
    storageState: await person.storageState(),
    viewport: { width: 320, height: 720 },
    isMobile: true,
    hasTouch: true,
  });
  const prev = process.env[loopbackHttpKey];
  process.env[loopbackHttpKey] = "on";
  try {
    const docs = await draft(person, "First draft");
    expect((await save(person, docs, 0)).status()).toBe(200);
    const other = await draft(stranger, "Private to another account");
    expect((await save(stranger, other, 0)).status()).toBe(200);
    const code = await newCode(cli);
    const page = await ctx.newPage();
    await page.goto(`${APP}/device`);
    const title = page.getByRole("heading", {
      name: "Command line sign-in",
    });
    await expect(title).toBeVisible();
    const field = page.getByLabel("Terminal code");
    const allow = page.getByRole("button", { name: "Approve" });
    await expect(allow).toHaveCount(0);
    await field.fill(code.user_code);
    await field.press("Enter");
    const head = page.getByRole("heading", {
      name: "Review terminal access",
    });
    await expect(head).toBeVisible();
    const grant = page.getByText(
      /read and edit your private draft,\s+upload pictures and publish/u,
    );
    await expect(grant).toBeVisible();
    const store = openServiceDatabase();
    try {
      const row = store.prepare(
        "SELECT status FROM device_code WHERE user_code = ?",
      );
      expect(row.get(code.user_code)).toEqual({ status: "pending" });
    } finally {
      store.close();
    }
    await allow.click();
    await expect(page.getByRole("status")).toContainText(
      "Access approved",
    );
    const ticket = await redeem(cli, code.device_code);
    const token = tokenResponse.parse(await ticket.json());
    expect(token.expires_in * 1000).toBeGreaterThanOrEqual(
      sessionLifetimeMs - 5000,
    );
    expect((await redeem(cli, code.device_code)).status()).toBe(400);
    const headers = { authorization: `Bearer ${token.access_token}` };
    const first = await cli.get(cliDraftPath, { headers });
    expect(await first.json()).toMatchObject({
      docs: { profile: { bio: "First draft" } },
      revision: 1,
    });
    const newer = {
      ...docs,
      profile: { ...docs.profile, bio: "Studio edit" },
    };
    expect((await save(person, newer, 1)).status()).toBe(200);
    const change = { field: "bio", value: "CLI edit", revision: 2 };
    const edits: Array<[object, number]> = [
      [{ ...change, revision: 1 }, 409],
      [{ ...change, field: "avatar" }, 400],
      [{ ...change, value: "" }, 400],
      [{ ...change, owner: "other" }, 400],
      [change, 200],
    ];
    for (const [data, code] of edits) {
      const res = await cli.put(cliDraftPath, { headers, data });
      expect(res.status()).toBe(code);
    }
    expect(await (await person.get("/api/site")).json()).toMatchObject({
      docs: { profile: { bio: "CLI edit" }, work: docs.work },
      revision: 3,
    });

    const file = await cli.post(cliPicturePath, {
      headers,
      data: PICTURE,
    });
    expect(file.status()).toBe(200);
    const picture: unknown = await file.json();
    const steps = [{ text: "A step", pictures: [picture] }];
    const work = docs.work.map((post) => ({ ...post, steps }));
    const patch = { docs: { ...newer, work }, revision: 3 };
    const apply = () =>
      cli.patch(cliDraftPath, { headers, data: patch });
    expect((await apply()).status()).toBe(200);
    expect((await apply()).status()).toBe(409);
    const address = unique();
    const release = (revision: number) =>
      cli.post(cliReleasePath, {
        headers,
        data: { address, revision },
      });
    expect((await release(3)).status()).toBe(409);
    expect((await release(4)).status()).toBe(200);
    await refuseOutsideDraft(cli, token.access_token);
    expect((await stranger.get(cliDraftPath)).status()).toBe(401);

    await page.goto(`${APP}/account`);
    const row = page.getByRole("button", {
      name: /Revoke sign-in from/u,
    });
    await row.click();
    await page
      .getByRole("button", { name: "Revoke sign-in", exact: true })
      .click();
    await expect(page.getByRole("status")).toContainText("revoked");
    const revoked = await cli.get(cliDraftPath, { headers });
    expect(revoked.status()).toBe(401);

    const next = await newCode(cli);
    const approved = await decide(person, next.user_code, "approved");
    expect(approved.status()).toBe(200);
    const second = await redeem(cli, next.device_code);
    const { access_token: access } = tokenResponse.parse(
      await second.json(),
    );
    const self = { authorization: `Bearer ${access}` };
    const db = openServiceDatabase();
    try {
      const row = db.prepare(`SELECT created_at AS created,
        expires_at AS end FROM cli_session WHERE token = ?`);
      const dates = sessionDates.parse(row.get(access));
      const span = dates.end - dates.created;
      const delta = Math.abs(span - sessionLifetimeMs);
      expect(delta).toBeLessThan(10);
      const expire = db.prepare(
        "UPDATE cli_session SET expires_at = ? WHERE token = ?",
      );
      expire.run(0, access);
      const read = await cli.get(cliDraftPath, { headers: self });
      expect(read.status()).toBe(401);
      const write = await cli.put(cliDraftPath, {
        headers: self,
        data: change,
      });
      expect(write.status()).toBe(401);
      expect(sessionDates.parse(row.get(access)).end).toBe(0);
      expire.run(dates.end, access);
    } finally {
      db.close();
    }
    const logout = await send(APP, cliSessionPath, {
      method: "DELETE",
      token: access,
    });
    expect(logout.status).toBe(204);
    const signedOut = await cli.get(cliDraftPath, { headers: self });
    expect(signedOut.status()).toBe(401);
  } finally {
    if (prev === undefined) {
      delete process.env[loopbackHttpKey];
    } else {
      process.env[loopbackHttpKey] = prev;
    }
    await Promise.all([
      ctx.close(),
      person.dispose(),
      stranger.dispose(),
      cli.dispose(),
    ]);
  }
});

test("limits terminal approval and revocation form bodies", async () => {
  const person = await join();
  try {
    const paths = ["/device?/review", "/device?/decide", "/account"];
    for (const path of paths) {
      const large = await person.post(path, {
        form: { code: "x".repeat(3000) },
      });
      expect(large.status(), path).toBe(413);
      const parts = await person.post(path, {
        multipart: { code: "abc" },
      });
      expect(parts.status(), path).toBe(415);
    }
  } finally {
    await person.dispose();
  }
});

test("limits bearer checks by client address", async () => {
  const cli = await terminal();
  const other = await terminal();
  const headers = {
    authorization: `Bearer ${cliTokenPrefix}${"a".repeat(32)}`,
  };
  try {
    for (let i = 0; i < 30; i += 1) {
      const res = await cli.get(cliDraftPath, { headers });
      expect(res.status()).toBe(401);
    }
    const res = await cli.delete(cliSessionPath, {
      headers: {
        authorization: `Bearer ${cliTokenPrefix}${"b".repeat(32)}`,
        "content-type": "application/json",
        "x-forwarded-for": "203.0.113.10",
      },
    });
    expect(res.status()).toBe(429);
    const reply = await other.get(cliDraftPath, { headers });
    expect(reply.status()).toBe(401);
  } finally {
    await Promise.all([cli.dispose(), other.dispose()]);
  }
});

test("refuses invalid clients and unusable codes", async () => {
  const person = await join();
  const cli = await terminal();
  const limited = await terminal();
  try {
    const wrong = await cli.post(codePath, {
      data: { client_id: "another-client" },
    });
    expect(errorResponse.parse(await wrong.json()).error).toBe(
      "invalid_client",
    );
    const bound = await cli.post(codePath, {
      data: { client_id: cliClientId, user_id: "another-account" },
    });
    expect(bound.status()).toBe(400);
    const denied = await newCode(cli);
    const no = await decide(person, denied.user_code, "denied");
    expect(no.status()).toBe(200);
    const refused = await redeem(cli, denied.device_code);
    expect(errorResponse.parse(await refused.json()).error).toBe(
      "access_denied",
    );
    const expired = await newCode(cli);
    const db = openServiceDatabase();
    try {
      const update = db.prepare(
        "UPDATE device_code SET expires_at = 0 WHERE user_code = ?",
      );
      update.run(expired.user_code);
    } finally {
      db.close();
    }
    const stale = await decide(person, expired.user_code, "approved");
    expect(stale.status()).toBe(400);
    const late = await redeem(cli, expired.device_code);
    const err = errorResponse.parse(await late.json());
    expect(err.error).toBe("expired_token");
    for (let i = 0; i < 5; i += 1) {
      await newCode(limited);
    }
    const overflow = await limited.post(codePath, {
      data: { client_id: cliClientId },
    });
    expect(overflow.status()).toBe(429);
  } finally {
    await Promise.all([
      person.dispose(),
      cli.dispose(),
      limited.dispose(),
    ]);
  }
});
