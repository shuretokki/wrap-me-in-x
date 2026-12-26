import { ResultAsync } from "neverthrow";
import type { SiteDocuments } from "#lib/content/site.ts";
import { folderMedia } from "./account-docs";

const WINDOWS_DEVICE_NAME =
  /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;

function postFile(id: string, used: Set<string>) {
  let name = `${id.replaceAll(/[^\w.-]+/g, "-")}.json`;
  while (
    WINDOWS_DEVICE_NAME.test(name) ||
    used.has(name.toLowerCase())
  ) {
    name = `_${name}`;
  }
  used.add(name.toLowerCase());
  return `content/work/${name}`;
}

const json = (doc: unknown) => `${JSON.stringify(doc, null, 2)}\n`;

async function archive(
  docs: SiteDocuments,
  read: (path: string) => Promise<ArrayBuffer>,
) {
  const { strToU8, zipSync } = await import("fflate");
  const files = [
    {
      name: "content/profile.json",
      bytes: strToU8(json(docs.profile)),
    },
    { name: "content/look.json", bytes: strToU8(json(docs.look)) },
  ];
  const used = new Set<string>();
  for (const { id, ...post } of docs.work) {
    files.push({
      name: postFile(id, used),
      bytes: strToU8(json(post)),
    });
  }
  for (const path of folderMedia(docs)) {
    files.push({
      name: `static${path}`,
      bytes: new Uint8Array(await read(path)),
    });
  }
  const tree = Object.fromEntries(
    files.map(({ name, bytes }) => [name, bytes]),
  );
  // pictures are small already, which makes compression a waste.
  return new Blob([zipSync(tree, { level: 0 })], {
    type: "application/zip",
  });
}

/**
 * Pack a CLI site folder into a ZIP archive.
 *
 * @param docs - Saved site documents with local media paths.
 * @param readMedia - Function that reads bytes for each media path.
 * @returns A ZIP blob, or an error message if an export fails.
 */
export const zipSite = (
  docs: SiteDocuments,
  readMedia: (path: string) => Promise<ArrayBuffer>,
) =>
  ResultAsync.fromPromise(
    archive(docs, readMedia),
    () => "Your site could not be downloaded. Try again.",
  );
