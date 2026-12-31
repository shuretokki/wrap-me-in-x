import { afterEach, beforeEach, expect, test } from "bun:test";
import { ResultAsync } from "neverthrow";
import {
  cliDraftPath,
  cliTokenPrefix,
  checkProfileField,
} from "#boundary/cli.ts";
import { parseArgs } from "#tools/cli/args.ts";
import { jsonFrom, send, serverOrigin } from "#tools/cli/studio.ts";

const loopbackHttpKey = "WRAP_CLI_ALLOW_LOOPBACK_HTTP";
const savedLoopbackHttp = process.env[loopbackHttpKey];

beforeEach(() => {
  delete process.env[loopbackHttpKey];
});

afterEach(() => {
  if (savedLoopbackHttp === undefined) {
    delete process.env[loopbackHttpKey];
  } else {
    process.env[loopbackHttpKey] = savedLoopbackHttp;
  }
});

test.each([
  ["https://studio.example/", "https://studio.example"],
  ["http://localhost:5173", undefined],
  ["http://127.0.0.1:5173/", undefined],
  ["http://studio.example", undefined],
  ["http://localhost.example", undefined],
  ["http://2130706433", undefined],
  ["http://[::1]:5173", undefined],
  ["https://person@studio.example", undefined],
  ["https://studio.example/device", undefined],
  ["https://studio.example/?query=yes", undefined],
])("checks Studio origin %s", (raw, want) => {
  expect(serverOrigin(raw)).toBe(want);
});

test("opts in to explicit loopback addresses only", () => {
  process.env[loopbackHttpKey] = "off";
  expect(serverOrigin("http://localhost:5173")).toBeUndefined();
  process.env[loopbackHttpKey] = "on";
  expect(serverOrigin("http://localhost:5173")).toBe(
    "http://localhost:5173",
  );
  expect(serverOrigin("http://127.0.0.1:5173/")).toBe(
    "http://127.0.0.1:5173",
  );
  expect(serverOrigin("http://localhost.example")).toBeUndefined();
  expect(serverOrigin("http://2130706433")).toBeUndefined();
});

test("bounds decoded bytes with room for larger draft replies", async () => {
  const doc = { profile: { bio: "界".repeat(1500) } };
  const text = JSON.stringify(doc);
  const res = new Response(new Blob([text]).stream(), {
    headers: { "content-length": "1" },
  });
  expect(await jsonFrom(res)).toBeUndefined();
  expect(await jsonFrom(new Response(text), 500)).toEqual(doc);
  expect(await jsonFrom(new Response("invalid"))).toBeUndefined();
  expect(await jsonFrom(res)).toBeUndefined();
  expect(await jsonFrom(new Response(null))).toBeUndefined();
});

test("rejects oversized replies even if cancellation fails", async () => {
  const body = new ReadableStream({
    start(ctrl) {
      ctrl.enqueue(new Uint8Array(5000));
    },
    cancel() {
      throw new Error("Connection already closed");
    },
  });
  expect(await jsonFrom(new Response(body))).toBeUndefined();
});

test("sends logout as a JSON API request", async () => {
  process.env[loopbackHttpKey] = "on";
  const api = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: (req) =>
      Response.json({
        method: req.method,
        type: req.headers.get("content-type"),
      }),
  });
  try {
    const res = await send(api.url.origin, "/api/cli/session", {
      method: "DELETE",
    });
    expect(await jsonFrom(res)).toEqual({
      method: "DELETE",
      type: "application/json",
    });
  } finally {
    await api.stop(true);
  }
});

test("accepts a hosted CV and clears optional profile facts", () => {
  expect(
    checkProfileField("cv", "https://example.com/cv.pdf").success,
  ).toBe(true);
  expect(
    checkProfileField("cv", "http://example.com/cv.pdf").success,
  ).toBe(false);
  expect(checkProfileField("cv", "/media/other.pdf").success).toBe(
    false,
  );
  for (const field of ["since", "cv"] as const) {
    expect(checkProfileField(field, "")).toMatchObject({
      success: true,
      data: undefined,
    });
  }
});

test("hosted commands take no site folder", () => {
  expect(parseArgs(["login", "site"]).request).toBeUndefined();
  expect(parseArgs(["show", "site"]).request).toBeUndefined();
  expect(parseArgs(["logout", "site"]).request).toBeUndefined();
  expect(parseArgs(["set", "bio"]).request).toBeUndefined();
  expect(parseArgs(["set", "bio", "Two words"]).request).toEqual({
    command: "set",
    field: "bio",
    value: "Two words",
    options: {},
  });
});

test("sends tokens only to their origin and refuses redirects", async () => {
  process.env[loopbackHttpKey] = "on";
  const token = `${cliTokenPrefix}${"a".repeat(32)}`;
  let reached = 0;
  let given = false;
  const other = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch() {
      reached += 1;
      return new Response();
    },
  });
  const origin = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req) {
      given = req.headers.get("authorization") === `Bearer ${token}`;
      return Response.redirect(other.url, 307);
    },
  });
  try {
    const cross = await ResultAsync.fromPromise(
      send(origin.url.origin, other.url.href, { token }),
      () => undefined,
    );
    const redir = await ResultAsync.fromPromise(
      send(origin.url.origin, cliDraftPath, { token }),
      () => undefined,
    );
    expect(cross.isErr()).toBe(true);
    expect(redir.isErr()).toBe(true);
    expect(given).toBe(true);
    delete process.env[loopbackHttpKey];
    given = false;
    const res = await ResultAsync.fromPromise(
      send(origin.url.origin, cliDraftPath, { token }),
      () => undefined,
    );
    expect(res.isErr()).toBe(true);
    expect(given).toBe(false);
    expect(reached).toBe(0);
  } finally {
    await Promise.all([origin.stop(true), other.stop(true)]);
  }
});
