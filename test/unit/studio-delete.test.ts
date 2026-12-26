import { expect, test } from "bun:test";
import { confirmsDelete } from "#studio/delete-confirmation.ts";

test("matches an address without case or outer spaces", () => {
  expect(confirmsDelete("  Robin-X  ", "robin-x")).toBe(true);
  expect(confirmsDelete("robin", "robin-x")).toBe(false);
  expect(confirmsDelete("robin -x", "robin-x")).toBe(false);
  expect(confirmsDelete("delete", "robin-x")).toBe(false);
});

test("matches delete for an account without an address", () => {
  expect(confirmsDelete("  DELETE  ", "")).toBe(true);
  expect(confirmsDelete("", "")).toBe(false);
});
