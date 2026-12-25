// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { basename, join } from "node:path";
import type { ZodType } from "zod";
import { parseJsonWithIssues } from "#boundary/json.ts";
import { listDirectory, readText } from "#boundary/site-files.ts";
import { postName } from "#lib/content/post-name.ts";
import {
  lookSchema,
  profileFileSchema,
  workSchema,
} from "#lib/content/schema.ts";
import type { Site } from "#lib/content/schema.ts";
import { toSite } from "#lib/content/site.ts";
import type { SiteDocuments } from "#lib/content/site.ts";
import {
  hasSteps,
  MAX_THREADS,
  THREAD_LIMIT,
} from "#lib/content/work-fields.ts";

export const PROFILE_FILE = "content/profile.json";
export const LOOK_FILE = "content/look.json";
export const WORK_DIR = "content/work";
export const MEDIA_DIR = "static/media";

export interface SiteProblem {
  file: string;
  field: string;
  message: string;
}

interface InvalidContent {
  error: string;
  problems: Array<SiteProblem>;
}

function invalid(file: string, msg?: string): InvalidContent {
  return {
    error:
      msg === undefined
        ? `Missing /${file}`
        : `Invalid /${file}: ${msg}`,
    problems: [{ file, field: "", message: msg ?? "Missing file" }],
  };
}

function read<T>(
  root: string,
  file: string,
  schema: ZodType<T>,
): InvalidContent | { value: T } {
  const src = readText(join(root, file));
  if (src.isErr()) {
    return invalid(file, src.error);
  }
  const doc = parseJsonWithIssues(src.value, schema);
  if (doc.isOk()) {
    return { value: doc.value };
  }
  const err = doc.error;
  if (typeof err === "string") {
    return invalid(file, err);
  }
  return {
    error: `Invalid /${file}: ${err.message}`,
    problems: err.issues.map((issue) => ({
      file,
      field: issue.path.map(String).join("."),
      message: issue.message,
    })),
  };
}

export function readLook(root: string) {
  return read(root, LOOK_FILE, lookSchema);
}

export function readProfile(root: string) {
  return read(root, PROFILE_FILE, profileFileSchema);
}

function readWork(root: string) {
  const dir = listDirectory(join(root, WORK_DIR));
  if (dir.isErr()) {
    return dir.error === undefined
      ? []
      : [
          {
            file: WORK_DIR,
            doc: invalid(WORK_DIR, dir.error),
          },
        ];
  }
  const work = dir.value
    .filter((el) => {
      return !el.isDirectory() && el.name.endsWith(".json");
    })
    .map((el) => el.name)
    .sort()
    .map((name) => {
      const file = `${WORK_DIR}/${name}`;
      return { file, doc: read(root, file, workSchema) };
    });
  const count = work.filter(
    ({ doc }) => "value" in doc && hasSteps(doc.value),
  ).length;
  if (count > MAX_THREADS) {
    work.push({ file: WORK_DIR, doc: invalid(WORK_DIR, THREAD_LIMIT) });
  }
  return work;
}

/**
 * Read each site document independently.
 *
 * @param root - Directory that contains content files.
 * @returns Look, profile, and work results with file errors
 * alongside valid documents.
 */
export function loadContent(root: string) {
  return {
    look: readLook(root),
    profile: readProfile(root),
    work: readWork(root),
  };
}

export function loadSite(
  root: string,
): { docs: SiteDocuments; site: Site } | InvalidContent {
  const { look, profile, work } = loadContent(root);
  if ("error" in look) {
    return look;
  }
  if ("error" in profile) {
    return profile;
  }
  const sorted: SiteDocuments["work"] = [];
  for (const { file, doc } of work) {
    if ("error" in doc) {
      return doc;
    }
    sorted.push({ ...doc.value, id: basename(file, ".json") });
  }
  sorted.sort(
    (a, b) =>
      (b.date ?? "").localeCompare(a.date ?? "") ||
      postName(a).localeCompare(postName(b)),
  );
  const docs = {
    look: look.value,
    profile: profile.value,
    work: sorted,
  };
  return { docs, site: toSite(docs) };
}
