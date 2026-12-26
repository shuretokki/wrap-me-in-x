// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { basename, join } from "node:path";
import { imageDimensionsFromData } from "image-dimensions";
import {
  hasPictureFile,
  listJson,
  readPicture,
  readText,
} from "#boundary/site-files.ts";
import type { Picture } from "#lib/content/schema.ts";
import { lookStyles } from "#lib/look/css.ts";
import {
  loadContent,
  LOOK_FILE,
  MEDIA_DIR,
  PROFILE_FILE,
} from "./load.ts";
import type { SiteProblem } from "./load.ts";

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
  lookStyles(look.value, src.value, (field, msg) =>
    problems.push({ file: LOOK_FILE, field, message: msg }),
  );
  return problems;
}

function sizeProblem(img: Picture, bytes: Uint8Array) {
  const real = imageDimensionsFromData(bytes);
  if (real === undefined) {
    return { field: "src", message: `Cannot read ${img.src}` };
  }
  const { width, height, type } = real;
  const same = img.width === width && img.height === height;
  // cameras store some photos sideways, and browsers turn them.
  const turned =
    (type === "jpeg" || type === "avif") &&
    img.width === height &&
    img.height === width;
  const message = `${img.src} is ${width} wide and ${height} high`;
  return same || turned ? undefined : { field: "width", message };
}

export function validateSite(
  siteRoot: string,
  appRoot: string,
): Array<SiteProblem> {
  const { look, profile, work } = loadContent(siteRoot);
  const problems = lookProblems(appRoot, look);
  const media = join(siteRoot, MEDIA_DIR);
  function picture(file: string, field: string, img: Picture) {
    const check = hasPictureFile(media, basename(img.src));
    if (check.isErr() || !check.value) {
      const msg = check.isErr() ? check.error : `Missing ${img.src}`;
      problems.push({
        file,
        field: `${field}.src`,
        message: msg,
      });
      return;
    }
    const bytes = readPicture(media, basename(img.src));
    const wrong = bytes && sizeProblem(img, bytes);
    if (wrong !== undefined) {
      const { field: part, message } = wrong;
      problems.push({ file, field: `${field}.${part}`, message });
    }
  }
  if ("problems" in profile) {
    problems.push(...profile.problems);
  } else {
    picture(PROFILE_FILE, "banner", profile.value.banner);
    picture(PROFILE_FILE, "avatar", profile.value.avatar);
    const { cv } = profile.value;
    if (cv?.startsWith("/") === true) {
      const found = hasPictureFile(media, basename(cv)).unwrapOr(false);
      if (!found) {
        const message = `Missing ${cv}`;
        problems.push({ file: PROFILE_FILE, field: "cv", message });
      }
    }
    const image = profile.value.footer?.image;
    if (image !== undefined) {
      picture(PROFILE_FILE, "footer.image", image);
    }
  }
  if ("value" in look && look.value.background?.image !== undefined) {
    picture(LOOK_FILE, "background.image", look.value.background.image);
  }
  checkWork(work, problems, picture);
  const known = new Set([
    PROFILE_FILE,
    LOOK_FILE,
    ...work.map(({ file }) => file),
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

function checkWork(
  work: ReturnType<typeof loadContent>["work"],
  problems: Array<SiteProblem>,
  picture: (file: string, field: string, img: Picture) => void,
) {
  for (const { file, doc } of work) {
    if ("problems" in doc) {
      problems.push(...doc.problems);
      continue;
    }
    for (const [idx, img] of doc.value.pictures.entries()) {
      picture(file, `pictures.${idx}`, img);
    }
    for (const [i, step] of (doc.value.steps ?? []).entries()) {
      for (const [j, img] of step.pictures.entries()) {
        picture(file, `steps.${i}.pictures.${j}`, img);
      }
    }
  }
}
