// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { join } from "node:path";
import type { ZodType } from "zod";
import { parseJsonWithIssues } from "../../src/boundary/json.ts";
import {
  listDirectory,
  readText,
} from "../../src/boundary/site-files.ts";
import {
  lookSchema,
  profileSchema,
  projectSchema,
} from "../../src/lib/content/schema.ts";
import type { Site } from "../../src/lib/content/schema.ts";

export const PROFILE_FILE = "content/profile.json";
export const LOOK_FILE = "content/look.json";
export const PROJECT_DIR = "content/projects";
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
    problems: [
      { file, field: "", message: msg ?? "Missing file" },
    ],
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

function readProjects(root: string) {
  const dir = listDirectory(join(root, PROJECT_DIR));
  if (dir.isErr()) {
    return dir.error === undefined
      ? []
      : [
          {
            file: PROJECT_DIR,
            doc: invalid(PROJECT_DIR, dir.error),
          },
        ];
  }
  return dir.value
    .filter((el) => {
      return !el.isDirectory() && el.name.endsWith(".json");
    })
    .map((el) => el.name)
    .sort()
    .map((name) => {
      const file = `${PROJECT_DIR}/${name}`;
      return { file, doc: read(root, file, projectSchema) };
    });
}

/**
 * Read each site document independently.
 *
 * @param root - Directory that contains content files.
 * @returns Look, profile, and project results with file errors
 * alongside valid documents.
 */
export function loadContent(root: string) {
  return {
    look: readLook(root),
    profile: read(root, PROFILE_FILE, profileSchema),
    projects: readProjects(root),
  };
}

export function loadSite(
  root: string,
): { site: Site } | InvalidContent {
  const { look, profile, projects } = loadContent(root);
  if ("error" in look) {
    return look;
  }
  if ("error" in profile) {
    return profile;
  }
  const sorted: Site["projects"] = [];
  for (const { doc } of projects) {
    if ("error" in doc) {
      return doc;
    }
    sorted.push(doc.value);
  }
  sorted.sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      a.name.localeCompare(b.name),
  );
  return {
    site: {
      background: look.value.background ?? "clouds",
      topBar: look.value.topBar ?? "name",
      startsPaused: look.value.motion === "off",
      profile: profile.value,
      projects: sorted,
    },
  };
}
