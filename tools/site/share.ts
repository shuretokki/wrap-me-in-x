import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ResultAsync } from "neverthrow";
import { readPicture } from "#boundary/site-files.ts";
import {
  SHARE_HEIGHT_PX,
  SHARE_WIDTH_PX,
  shareSources,
} from "#lib/content/share-picture.ts";
import type { SharePictures } from "#lib/content/share-picture.ts";
import { loadSite, MEDIA_DIR } from "#tools/site/load.ts";

const IMAGES_CONFIG = fileURLToPath(
  new URL("./image-build.json", import.meta.url),
);

async function prepare(root: string) {
  const site = loadSite(root);
  const pictures: SharePictures = {};
  const files = new Map<string, Uint8Array>();
  if ("error" in site) {
    return { pictures, files };
  }
  const result = await ResultAsync.fromPromise(
    import("wrangler").then(({ getPlatformProxy }) =>
      getPlatformProxy<{ IMAGES: ImagesBinding }>({
        configPath: IMAGES_CONFIG,
        envFiles: [],
        persist: false,
        remoteBindings: false,
      }),
    ),
    String,
  );
  if (result.isErr()) {
    return { pictures, files };
  }
  const proxy = result.value;
  await using _lifetime = { [Symbol.asyncDispose]: proxy.dispose };
  for (const src of shareSources(site.docs)) {
    const result = await ResultAsync.fromPromise(
      encode(root, src, proxy.env.IMAGES),
      String,
    );
    const jpg = result.unwrapOr(undefined);
    if (jpg !== undefined) {
      const hash = createHash("sha256").update(jpg).digest("hex");
      const name = `share-${hash}.jpg`;
      files.set(name, jpg);
      pictures[src] = {
        src: `/media/${name}`,
        width: SHARE_WIDTH_PX,
        height: SHARE_HEIGHT_PX,
      };
    }
  }
  return { pictures, files };
}

async function encode(
  root: string,
  src: string,
  images: ImagesBinding,
) {
  const bytes = readPicture(join(root, MEDIA_DIR), basename(src));
  if (bytes === undefined) {
    return undefined;
  }
  const output = await images
    .input(new Blob([bytes]).stream())
    .transform({
      width: SHARE_WIDTH_PX,
      height: SHARE_HEIGHT_PX,
      fit: "cover",
    })
    .output({ format: "image/jpeg" });
  return new Uint8Array(await output.response().arrayBuffer());
}

const builds = new Map<string, ReturnType<typeof prepare>>();

export function folderShares(root: string) {
  const found = builds.get(root);
  if (found !== undefined) {
    return found;
  }
  const shares = prepare(root);
  builds.set(root, shares);
  return shares;
}

export async function writeFolderShares(root: string, pages: string) {
  const { files } = await folderShares(root);
  for (const [name, bytes] of files) {
    await writeFile(join(pages, "media", name), bytes);
  }
  builds.delete(root);
}
