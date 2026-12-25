import { afterAll, beforeAll, expect, spyOn, test } from "bun:test";
import { readGithubTotals } from "../../src/boundary/github";

const HOUR_MS = 60 * 60 * 1000;
const fresh = { followers: 7, following: 1 };
const old = { followers: 3, following: 1 };
const saved = new Map<string, string>();
const net = spyOn(globalThis, "fetch");
const before = Object.getOwnPropertyDescriptor(
  globalThis,
  "localStorage",
);

function keep(login: string, at: number, text: string) {
  saved.set(`github:${login}`, String(at));
  saved.set(`github:${login}:${at}`, text);
}

beforeAll(() => {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, val: string) => saved.set(key, val),
      removeItem: (key: string) => saved.delete(key),
    },
  });
  net.mockImplementation(
    Object.assign(() => Promise.resolve(Response.json(fresh)), {
      preconnect: fetch.preconnect,
    }),
  );
});

afterAll(() => {
  net.mockRestore();
  if (before === undefined) {
    Reflect.deleteProperty(globalThis, "localStorage");
  } else {
    Object.defineProperty(globalThis, "localStorage", before);
  }
});

test("reuses an answer that this browser saved within an hour", async () => {
  keep("recent", Date.now() - HOUR_MS / 2, JSON.stringify(old));
  const res = await readGithubTotals("recent");
  expect(res._unsafeUnwrap()).toEqual(old);
  expect(net).not.toHaveBeenCalled();
});

test("asks again after an hour and replaces that answer", async () => {
  const at = Date.now() - 2 * HOUR_MS;
  keep("late", at, JSON.stringify(old));
  const res = await readGithubTotals("late");
  expect(res._unsafeUnwrap()).toEqual(fresh);
  expect(saved.has(`github:late:${at}`)).toBe(false);
  const now = saved.get("github:late");
  expect(saved.get(`github:late:${now ?? ""}`)).toBe(
    JSON.stringify(fresh),
  );
});

test("asks again when saved text is broken", async () => {
  keep("broken", Date.now(), "{oops");
  const res = await readGithubTotals("broken");
  expect(res._unsafeUnwrap()).toEqual(fresh);
});
