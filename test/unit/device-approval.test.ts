import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const devicePageUrl = new URL(
  "../../src/service/routes/device/+page.svelte",
  import.meta.url,
);
const deviceMarkup = readFileSync(devicePageUrl, "utf8");
const deviceForms = [
  ...deviceMarkup.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gu),
];

test("entering a terminal code can only submit for review", () => {
  const entry = deviceForms.find(([, , body = ""]) =>
    body.includes("required"),
  );
  expect(entry?.[1]).toContain('action="?/review"');
  expect(entry?.[2]).toContain('name="code"');
  expect(entry?.[2]).toContain("<Field");
  expect(entry?.[2]).not.toContain("Approve");
  expect(entry?.[2]).not.toContain('name="decision"');
});

test("review puts Deny before Approve and shows access", () => {
  const allow = deviceForms.find(([, , body = ""]) =>
    body.includes('value="approved"'),
  );
  expect(allow?.[1]).toContain('action="?/decide"');
  expect(allow?.[2]).toContain("Approve");
  expect(allow?.[2]).toContain("form.reviewCode");
  const order = allow?.[2]?.matchAll(
    /name="decision"\s+value="([^"]+)"/gu,
  );
  expect(Array.from(order ?? [], ([, val]) => val)).toEqual([
    "denied",
    "approved",
  ]);
  expect(deviceMarkup).toContain("read your private draft");
  expect(deviceMarkup).toContain("for 30 days");
});
