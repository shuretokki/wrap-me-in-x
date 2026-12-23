// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { basename, join } from "node:path";
import { Result } from "neverthrow";
import {
  hasPictureFile,
  listJson,
  readText,
} from "../../src/boundary/site-files.ts";
import type { Picture } from "../../src/lib/content/schema.ts";
import { lookStyles } from "../look/css.ts";
import {
  loadContent,
  LOOK_FILE,
  MEDIA_DIR,
  PROFILE_FILE,
} from "./load.ts";
import type { SiteProblem } from "./load.ts";

const checkLook = Result.fromThrowable(lookStyles, String);

function lookProblems(
  root: string,
  look: ReturnType<typeof loadContent>["look"],
) {
  if ("problems" in look) {
    return look.problems;
  }
  const src = readText(join(root, "src/styles/theme.css"));
  if (src.isErr()) {
    throw new Error(src.error ?? "Missing app theme");
  }
  const problems: Array<SiteProblem> = [];
  const css = checkLook(look.value, src.value, (field, msg) =>
    problems.push({ file: LOOK_FILE, field, message: msg }),
  );
  if (css.isErr()) {
    problems.push({
      file: LOOK_FILE,
      field: "",
      message: css.error,
    });
  }
  return problems;
}

export function validateSite(
  siteRoot: string,
  appRoot: string,
): Array<SiteProblem> {
  const { look, profile, projects } = loadContent(siteRoot);
  const problems = lookProblems(appRoot, look);
  const media = join(siteRoot, MEDIA_DIR);
  function picture(file: string, field: string, img: Picture) {
    const check = hasPictureFile(media, basename(img.src));
    if (check.isErr() || !check.value) {
      const msg = check.isErr()
        ? check.error
        : `Missing ${img.src}`;
      problems.push({
        file,
        field: `${field}.src`,
        message: msg,
      });
    }
  }
  if ("problems" in profile) {
    problems.push(...profile.problems);
  } else {
    picture(PROFILE_FILE, "banner", profile.value.banner);
    picture(PROFILE_FILE, "avatar", profile.value.avatar);
  }
  checkProjects(projects, problems, picture);
  const known = new Set([
    PROFILE_FILE,
    LOOK_FILE,
    ...projects.map(({ file }) => file),
  ]);
  const files = listJson(join(siteRoot, "content"));
  if (files.isErr() && files.error !== undefined) {
    problems.push({
      file: "content",
      field: "",
      message: files.error,
    });
  }
  for (const file of files.unwrapOr([])) {
    if (!known.has(file)) {
      problems.push({
        file,
        field: "",
        message: "Unknown content file",
      });
    }
  }
  return problems;
}

function checkProjects(
  projects: ReturnType<typeof loadContent>["projects"],
  problems: Array<SiteProblem>,
  picture: (file: string, field: string, img: Picture) => void,
) {
  const urls = new Map<string, string>();
  for (const { file, doc } of projects) {
    if ("problems" in doc) {
      problems.push(...doc.problems);
      continue;
    }
    const { url } = doc.value;
    const first = urls.get(url);
    if (first === undefined) {
      urls.set(url, file);
    } else {
      problems.push({
        file,
        field: "url",
        message: `Duplicate URL in ${first}`,
      });
    }
    picture(file, "picture", doc.value.picture);
  }
}
