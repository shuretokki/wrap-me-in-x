import { mkdir, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { ResultAsync } from "neverthrow";
import { fetchCover } from "#boundary/video-cover.ts";
import { readPlayer } from "#lib/content/player.ts";
import type { Site } from "#lib/content/schema.ts";

/**
 * Write each cover once per build and warn if a cover fails.
 *
 * @param buildDir - Directory that receives static pages and assets.
 * @param posts - Posts that can contain video URLs.
 * @param fetchSource - Function that sends requests to video services.
 */
export async function writeCovers(
  buildDir: string,
  posts: Site["work"],
  fetchSource?: Parameters<typeof fetchCover>[1],
) {
  const seen = new Set<string>();
  const dir = join(buildDir, "cover");
  for (const post of posts) {
    const path = readPlayer(post.player)?.cover;
    if (path === undefined || seen.has(path)) {
      continue;
    }
    seen.add(path);
    const saved = await fetchCover(path, fetchSource).andThen(
      ({ bytes }) =>
        ResultAsync.fromPromise(
          mkdir(dir, { recursive: true }).then(() =>
            writeFile(join(dir, basename(path)), new Uint8Array(bytes)),
          ),
          () => "write failed",
        ),
    );
    if (saved.isErr()) {
      const id = JSON.stringify(post.id);
      process.stderr.write(`Cover unavailable for ${id}.\n`);
    }
  }
}
