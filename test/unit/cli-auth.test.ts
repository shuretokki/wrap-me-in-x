import { Database } from "bun:sqlite";
import { expect, spyOn, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { DrizzleQueryError } from "drizzle-orm/errors";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { z } from "zod";
import {
  cliAuthPath,
  cliClientId,
  cliToken,
  deviceGrant,
} from "#boundary/cli.ts";
import { createServiceAuth } from "#service/server/auth-logging.ts";
import {
  browserRateLimit,
  createCliAuth,
} from "#service/server/cli-auth.ts";
import { readCliForm } from "#service/server/failures.ts";
import {
  account,
  rateLimit,
  session,
  user,
  verification,
} from "#service/server/schema.ts";

const studioOrigin = "https://studio.example";
const codeShape = z.object({
  device_code: z.string(),
  user_code: z.string(),
});
const errorShape = z.object({ error: z.string() });
const tokenShape = z.object({
  access_token: cliToken,
  expires_in: z.number(),
});

function setup(sql: Database, rejectedParam?: string) {
  const dir = new URL("../../src/service/migrations/", import.meta.url);
  const paths = readdirSync(dir)
    .filter((p) => p.endsWith(".sql"))
    .sort();
  for (const path of paths) {
    sql.exec(readFileSync(new URL(path, dir), "utf8"));
  }
  sql.exec(`insert into user (id, name, email)
    values ('one', 'One', 'one@example.com')`);
  const db = drizzle((query, args: Array<unknown>) => {
    const bind = args.map((v) =>
      typeof v === "string" || typeof v === "number" ? v : null,
    );
    if (rejectedParam !== undefined && bind.includes(rejectedParam)) {
      throw new Error(rejectedParam);
    }
    return Promise.resolve({ rows: sql.query(query).values(...bind) });
  });
  return db;
}

const authConfig = {
  baseURL: studioOrigin,
  secret: crypto.randomUUID(),
};

interface DeviceRequest {
  client_id: string;
  user_id?: string;
  device_code?: string;
  grant_type?: string;
}

function post(path: string, data: DeviceRequest, ip = "10.0.0.1") {
  return new Request(`${studioOrigin}${cliAuthPath}/device/${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "cf-connecting-ip": ip,
    },
    body: JSON.stringify(data),
  });
}

test("keeps redemption query details out of auth logs", async () => {
  const marker = "private-device-code-marker";
  using sql = new Database(":memory:");
  const auth = createCliAuth(setup(sql, marker), authConfig);
  const stderr = spyOn(process.stderr, "write").mockReturnValue(true);
  const consoleError = spyOn(console, "error").mockImplementation(
    () => {},
  );
  const consoleWarn = spyOn(console, "warn").mockImplementation(
    () => {},
  );
  const consoleLog = spyOn(console, "log").mockImplementation(() => {});
  try {
    const req = post("token", {
      client_id: cliClientId,
      device_code: marker,
      grant_type: deviceGrant,
    });
    expect((await auth.handler(req)).status).toBe(500);

    const query = new DrizzleQueryError(
      marker,
      [marker],
      new Error(marker),
    );
    const ctx = await auth.$context;
    ctx.logger.error(query.message, query);
    ctx.logger.warn(query.message, query);
    expect(stderr.mock.calls).toEqual([
      ["auth.request_failed\n"],
      ["auth.error\n"],
      ["auth.warning\n"],
    ]);
    expect(consoleError.mock.calls).toEqual([]);
    expect(consoleLog.mock.calls).toEqual([]);
    expect(consoleWarn.mock.calls).toEqual([]);
  } finally {
    stderr.mockRestore();
    consoleError.mockRestore();
    consoleWarn.mockRestore();
    consoleLog.mockRestore();
  }
});

test("one approved code creates one isolated session", async () => {
  using sql = new Database(":memory:");
  const auth = createCliAuth(setup(sql), authConfig);
  const client = { client_id: cliClientId };
  const code = await auth.handler(post("code", client));
  expect(code.status).toBe(200);
  const grant = codeShape.parse(await code.json());
  const url = new URL(`${studioOrigin}${cliAuthPath}/device`);
  url.searchParams.set("user_code", grant.user_code);
  const req = new Request(url, {
    headers: { "cf-connecting-ip": "10.0.0.1" },
  });
  const res = await auth.handler(req);
  expect(res.status).toBe(200);
  sql.run(
    `update device_code set status = 'approved', user_id = 'one'
    where user_code = ?`,
    [grant.user_code],
  );
  const token = () =>
    post("token", {
      device_code: grant.device_code,
      client_id: cliClientId,
      grant_type: deviceGrant,
    });
  const responses = await Promise.all([
    auth.handler(token()),
    auth.handler(token()),
  ]);
  const statuses = responses
    .map((res) => res.status)
    .sort((a, b) => a - b);
  expect(statuses).toEqual([200, 400]);
  const ok = responses.find((res) => res.ok);
  const data = tokenShape.parse(await ok?.json());
  expect(ok?.headers.has("set-cookie")).toBe(false);
  expect(data.expires_in).toBeGreaterThanOrEqual(30 * 24 * 60 * 60 - 1);
  expect(sql.query("select user_id from session").values()).toEqual([]);
  expect(
    sql
      .query("select user_id from cli_session where token = ?")
      .values(data.access_token),
  ).toEqual([["one"]]);
});

test("code issuance checks client ID and enforces limits", async () => {
  using sql = new Database(":memory:");
  const auth = createCliAuth(setup(sql), authConfig);
  const other = { client_id: "other" };
  const wrong = await auth.handler(post("code", other));
  const rejected = errorShape.parse(await wrong.json());
  expect(rejected.error).toBe("invalid_client");
  const bound = { client_id: cliClientId, user_id: "one" };
  const prebound = await auth.handler(post("code", bound));
  const invalid = errorShape.parse(await prebound.json());
  expect(invalid.error).toBe("invalid_request");
  const client = { client_id: cliClientId };
  for (let i = 0; i < 5; i += 1) {
    const res = await auth.handler(post("code", client, "10.0.0.2"));
    expect(res.status).toBe(200);
  }
  const limited = await auth.handler(post("code", client, "10.0.0.2"));
  expect(limited.status).toBe(429);
});

test.each([
  ["denied", 60_000, "access_denied"],
  ["pending", -1000, "expired_token"],
])("refuses %s codes at offset %i ms", async (state, delta, err) => {
  using sql = new Database(":memory:");
  const auth = createCliAuth(setup(sql), authConfig);
  const client = { client_id: cliClientId };
  const res = await auth.handler(post("code", client));
  const code = codeShape.parse(await res.json());
  sql.run(
    `update device_code set status = ?, expires_at = ?
    where user_code = ?`,
    [state, Date.now() + delta, code.user_code],
  );
  const reply = await auth.handler(
    post("token", {
      ...client,
      device_code: code.device_code,
      grant_type: deviceGrant,
    }),
  );
  expect(reply.status).toBe(400);
  expect(errorShape.parse(await reply.json()).error).toBe(err);
  const sessions = sql.query("select user_id from cli_session");
  expect(sessions.values()).toEqual([]);
});

test("browser cleanup keeps active terminal limits", async () => {
  using sql = new Database(":memory:");
  const db = setup(sql);
  const cli = createCliAuth(db, authConfig);
  const browser = createServiceAuth({
    ...authConfig,
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema: { account, rateLimit, session, user, verification },
    }),
    rateLimit: { ...browserRateLimit, enabled: true },
  });
  const body = { client_id: cliClientId };
  for (let i = 0; i < 5; i += 1) {
    expect((await cli.handler(post("code", body))).status).toBe(200);
  }
  const check = () =>
    browser.handler(
      new Request(`${studioOrigin}/api/auth/get-session`, {
        headers: { "x-forwarded-for": "10.0.0.8" },
      }),
    );
  expect((await check()).status).toBe(200);
  const now = Date.now();
  sql.run("update rate_limit set last_request = ?", [now - 90_000]);
  sql.run(
    `insert into rate_limit (id, key, count, last_request)
    values ('decision', 'cli-decision:one', 10, ?),
           ('stale', 'stale', 1, ?)`,
    [now - 90_000, now - 360_000],
  );
  expect((await check()).status).toBe(200);
  expect((await cli.handler(post("code", body))).status).toBe(429);
  const rows = sql.query(
    "select id from rate_limit where id in ('decision', 'stale')",
  );
  expect(rows.values()).toEqual([["decision"]]);
});

test.each(["code", "token"])("limits device %s body", async (path) => {
  using sql = new Database(":memory:");
  const auth = createCliAuth(setup(sql), authConfig);
  const url = `${studioOrigin}${cliAuthPath}/device/${path}`;
  const req = new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: new Blob(["x".repeat(3000)]).stream(),
  });
  expect(req.headers.has("content-length")).toBe(false);
  expect((await auth.handler(req)).status).toBe(413);
  const brokenReq = new Request(url, {
    method: "POST",
    headers: req.headers,
    body: new ReadableStream({
      start(ctrl) {
        ctrl.error(new Error("Request interrupted"));
      },
    }),
  });
  expect((await auth.handler(brokenReq)).status).toBe(503);
  const rows = sql.query("select count from rate_limit").values();
  expect(rows).toEqual([]);
});

const submitCliForm = (body: BodyInit) =>
  readCliForm(new Request(studioOrigin, { method: "POST", body }));

test("terminal forms accept bounded URL-encoded fields", async () => {
  const ok = await submitCliForm(new URLSearchParams({ code: "A&B" }));
  expect(ok.form?.get("code")).toBe("A&B");
  const big = await submitCliForm(
    new URLSearchParams({ code: "a".repeat(3000) }),
  );
  expect(big.status).toBe(413);
  expect((await submitCliForm(new FormData())).status).toBe(415);
  const body = new ReadableStream({
    start(ctrl) {
      ctrl.error(new Error("Request interrupted"));
    },
  });
  const req = new Request(studioOrigin, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  expect((await readCliForm(req)).status).toBe(503);
});
