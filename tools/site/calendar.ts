// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { requestCalendar } from "../../src/boundary/github-calendar.ts";
import { loadSite } from "./load.ts";

/**
 * Share one calendar request between page rendering and static output.
 *
 * Skip a calendar when a tab is hidden or GitHub cannot supply one.
 *
 * @param root - Folder containing this site's profile.
 * @returns A function that resolves to a calendar or undefined.
 */
export function buildCalendar(root: string) {
  async function read() {
    const content = loadSite(root);
    if ("error" in content) {
      return undefined;
    }
    const { github, githubTab } = content.docs.profile;
    if (github === undefined || githubTab?.shown !== true) {
      return undefined;
    }
    const token = process.env["GITHUB_TOKEN"];
    if (token) {
      const res = await requestCalendar(token, github);
      if (res.isOk()) {
        return res.value.calendar;
      }
    }
    process.stdout.write("GitHub contribution calendar skipped.\n");
    return undefined;
  }

  let promise: ReturnType<typeof read> | undefined;
  return () => {
    promise ??= read();
    return promise;
  };
}
