import { expect, test } from "bun:test";
import { isHidden } from "#service/server/visibility.ts";

const APP = "https://studio.example";
const PAGES = "https://pages.example";

test.each([
  { test: "", index: "", app: false, pages: false },
  { test: "on", index: "", app: true, pages: true },
  { test: "on", index: "on", app: true, pages: false },
])("hides a test version from search: %o", (row) => {
  const setup = {
    TEST_VERSION: row.test,
    INDEX_PAGES: row.index,
    PAGES_ORIGIN: PAGES,
  };
  expect(isHidden(APP, setup)).toBe(row.app);
  expect(isHidden(PAGES, setup)).toBe(row.pages);
});
