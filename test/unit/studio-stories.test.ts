import { expect, test } from "bun:test";
import { Glob } from "bun";

const sharedParts = [
  "AddressText",
  "Button",
  "ButtonGroup",
  "Choice",
  "ColourField",
  "Confirm",
  "DateField",
  "Empty",
  "Field",
  "IconButton",
  "LinkActions",
  "ListRow",
  "LocationField",
  "Message",
  "OfflineConfirm",
  "PhoneField",
  "RadioRow",
  "RangeField",
  "RepoList",
  "SelectField",
  "Sheet",
  "StatusDot",
  "Switch",
];

/** Feature parts and screens, which browser tests cover in Studio. */
const featureParts = [
  "AccountPanel",
  "AccountSignIn",
  "AddMenu",
  "AddRow",
  "Chips",
  "EditRow",
  "Glyph",
  "Group",
  "IconSample",
  "LinkList",
  "OwnEffect",
  "PicturePicker",
  "Preview",
  "PublishForm",
  "PublishStatus",
  "Sample",
  "SectionList",
  "Studio",
];

async function readAll(pattern: string) {
  return Promise.all(
    Array.from(new Glob(pattern).scanSync("src"), async (path) => ({
      path,
      text: await Bun.file(`src/${path}`).text(),
    })),
  );
}

test("every part in our Studio system appears in a story", async () => {
  const stories = await readAll("studio/*.stories.svelte");
  const gaps = sharedParts.filter((part) => {
    const tag = new RegExp(`<${part}(?:\\s|/?>)`);
    return !stories.some(({ text }) => tag.test(text));
  });
  expect(gaps).toEqual([]);
});

test("each part with several users is named in a list", async () => {
  const users = new Map<string, number>();
  for (const { path, text } of await readAll(
    "{studio,service}/**/*.svelte",
  )) {
    if (!path.endsWith(".stories.svelte")) {
      for (const [, part = ""] of text.matchAll(
        /import (\w+) from "(?:\.|#studio)\/\w+\.svelte"/g,
      )) {
        users.set(part, (users.get(part) ?? 0) + 1);
      }
    }
  }
  const known = new Set([...sharedParts, ...featureParts]);
  const missing = [...users].flatMap(([part, count]) =>
    count > 1 && !known.has(part) ? [part] : [],
  );
  expect(missing).toEqual([]);
});
