import { error } from "@sveltejs/kit";
import type { ZodType } from "zod";
import { parseJson } from "../boundary/json";
import {
  lookSchema,
  profileSchema,
  projectSchema,
} from "../lib/content/schema";
import type { Site } from "../lib/content/schema";
import type { PageServerLoad } from "./$types";

const PROFILE_PATH = "/content/profile.json";
const LOOK_PATH = "/content/look.json";
const files = import.meta.glob<string>(
  [
    "/content/profile.json",
    "/content/look.json",
    "/content/projects/*.json",
  ],
  { eager: true, import: "default", query: "?raw" },
);

function fail(message: string): never {
  // sveltekit prints only a status for a failed prerender
  process.stderr.write(`${message}\n`);
  error(500, message);
}

function read<T>(path: string, schema: ZodType<T>): T {
  const src = files[path];
  if (src === undefined) {
    fail(`Missing ${path}`);
  }
  const doc = parseJson(src, schema);
  if (doc.isErr()) {
    fail(`Invalid ${path}: ${doc.error}`);
  }
  return doc.value;
}

export const load: PageServerLoad = (): Site => {
  const look = read(LOOK_PATH, lookSchema);
  return {
    background: look.background ?? "clouds",
    startsPaused: look.motion === "off",
    profile: read(PROFILE_PATH, profileSchema),
    projects: Object.keys(files)
      .filter((path) => path.startsWith("/content/projects/"))
      .map((path) => read(path, projectSchema))
      .sort((a, b) => {
        const cmp = b.date.localeCompare(a.date);
        return cmp === 0 ? a.name.localeCompare(b.name) : cmp;
      }),
  };
};
