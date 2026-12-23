// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { join } from "node:path";
import { ResultAsync } from "neverthrow";
import { writeStarter } from "../../src/boundary/site-output.ts";
import { profileSchema } from "../../src/lib/content/schema.ts";
import {
  loadContent,
  LOOK_FILE,
  PROFILE_FILE,
  PROJECT_DIR,
} from "../site/load.ts";
import type { ProfileOptions } from "./args.ts";

const profileFields: Array<keyof ProfileOptions> = [
  "name",
  "handle",
  "bio",
  "location",
  "url",
];
const SAMPLE_PROJECT_FILE = `${PROJECT_DIR}/bookbinder.json`;

function defaults(handle: string) {
  return {
    bio: "My portfolio",
    location: "Earth",
    url: `https://example.com/${encodeURIComponent(handle)}`,
  };
}

async function promptMissing(options: ProfileOptions) {
  const { text, isCancel } = await import("@clack/prompts");
  for (const key of profileFields) {
    if (options[key] !== undefined) {
      continue;
    }
    const base = defaults(options.handle ?? "");
    const val = await text({
      message: `Profile ${key}`,
      output: process.stderr,
      ...(key === "name" || key === "handle"
        ? {
            validate: (val) =>
              val?.trim() ? undefined : `Enter ${key}`,
          }
        : { defaultValue: base[key] }),
    });
    if (isCancel(val)) {
      throw new Error("Site creation cancelled");
    }
    options[key] = val;
  }
}

interface StarterSiteOptions {
  app: string;
  dir: string;
  options: ProfileOptions;
  interactive: boolean;
}

function profileProblems(
  opts: ProfileOptions,
  requireIdentity: boolean,
) {
  const problems = [];
  for (const key of profileFields) {
    const val = opts[key];
    const flag = `--${key}`;
    if (val === undefined) {
      if (
        requireIdentity &&
        (key === "name" || key === "handle")
      ) {
        problems.push({
          file: PROFILE_FILE,
          field: flag,
          message: `Missing ${flag}`,
        });
      }
    } else if (!profileSchema.shape[key].safeParse(val).success) {
      const rule =
        key === "url" ? "be an https:// address" : "contain text";
      problems.push({
        file: PROFILE_FILE,
        field: flag,
        message: `${flag} must ${rule}`,
      });
    }
  }
  return problems;
}

async function scaffold(req: StarterSiteOptions) {
  const { app, dir, options, interactive } = req;
  const opts = { ...options };
  const problems = profileProblems(opts, !interactive);
  if (problems.length > 0) {
    return { code: 2, problems };
  }
  if (interactive) {
    await promptMissing(opts);
    const errs = profileProblems(opts, true);
    if (errs.length > 0) {
      return { code: 2, problems: errs };
    }
  }
  return writeSample(app, dir, opts);
}

function writeSample(
  app: string,
  dir: string,
  opts: ProfileOptions,
) {
  const { name, handle, bio, location, url } = opts;
  const base = defaults(handle ?? "");
  const { profile, projects } = loadContent(app);
  const book = projects.find(
    ({ file }) => file === SAMPLE_PROJECT_FILE,
  );
  if ("error" in profile) {
    return { code: 1, message: profile.error };
  }
  if (book === undefined || "error" in book.doc) {
    const msg = `Cannot read sample ${SAMPLE_PROJECT_FILE}`;
    return { code: 1, message: msg };
  }
  const doc = profileSchema.safeParse({
    ...profile.value,
    name,
    handle,
    bio: bio ?? base.bio,
    location: location ?? base.location,
    url: url ?? base.url,
    since: "New here",
    following: 0,
    followers: 0,
  });
  if (!doc.success) {
    return {
      code: 1,
      message: "Cannot create a profile from app starter content",
    };
  }
  const { link: _, ...post } = book.doc.value;
  const files = {
    [PROFILE_FILE]: doc.data,
    [LOOK_FILE]: {},
    [SAMPLE_PROJECT_FILE]: {
      ...post,
      url: "https://example.com/projects/bookbinder",
    },
  };
  const media = [doc.data.avatar, doc.data.banner, post.picture];
  const pictures = new Map(
    media.map(({ src }) => {
      const path = `static${src}`;
      return [path, join(app, path)];
    }),
  );
  const res = writeStarter(dir, files, pictures);
  return res.isOk()
    ? { code: 0, path: dir }
    : { code: 1, message: res.error };
}

/**
 * Create a starter site in a new or empty directory.
 *
 * @param request - Site paths, profile options, and prompt mode.
 * @returns A command exit code with its path or message, or an
 * error message if creation stops unexpectedly.
 */
export function createStarterSite(request: StarterSiteOptions) {
  return ResultAsync.fromPromise(scaffold(request), String);
}
