import { pushState } from "$app/navigation";
import { page } from "$app/state";
import { tick } from "svelte";
import type { SettingsLevel, Tab } from "./groups";

let traversal: Promise<void> | undefined;
let opening: Promise<void> | undefined;

function sharedDepth(level: SettingsLevel, len: number) {
  const sheet = page.state.sheet;
  if (sheet === undefined || sheet.tab !== level.tab) {
    return 0;
  }
  if (sheet.postId !== level.postId) {
    return 1;
  }
  if (sheet.group !== level.group) {
    return level.postId === undefined ? 1 : 2;
  }
  return len;
}

/**
 * Navigate to an ancestor already in browser history.
 *
 * @param delta - Negative number of entries to go back.
 * @returns A promise that resolves after settings show an ancestor.
 */
export function backSettings(delta: number) {
  if (traversal === undefined) {
    const prior = page.state.sheet;
    let stop: (() => void) | undefined;
    traversal = new Promise<void>((resolve) => {
      stop = $effect.root(() => {
        $effect(() => {
          if (page.state.sheet !== prior) {
            resolve();
          }
        });
      });
      history.go(delta);
    }).then(async () => {
      stop?.();
      await tick();
      traversal = undefined;
    });
  }
  return traversal;
}

/**
 * Open settings with a browser history entry for each parent.
 *
 * @param level - Tab, optional post ID and optional section.
 * @returns A promise that resolves when settings reach this level.
 */
export function openSettings(level: SettingsLevel) {
  const req = (opening ?? Promise.resolve()).then(() => visit(level));
  opening = req;
  const clear = () => {
    if (opening === req) {
      opening = undefined;
    }
  };
  void req.then(clear, clear);
  return req;
}

async function visit(level: SettingsLevel) {
  await traversal;
  const { tab, postId, group } = level;
  const path: Array<SettingsLevel> = [{ tab }];
  if (postId !== undefined) {
    path.push({ tab, postId });
  }
  if (group !== undefined) {
    path.push({ tab, postId, group });
  }

  const sheet = page.state.sheet;
  const depth = sharedDepth(level, path.length);
  if (sheet !== undefined && depth < sheet.depth) {
    await backSettings(depth - sheet.depth);
  }

  for (const [i, next] of path.slice(depth).entries()) {
    await pushState("", { sheet: { ...next, depth: depth + i + 1 } });
  }
}

/**
 * Close settings and leave browser history as it was before them.
 *
 * @returns A promise that resolves when no settings show.
 */
export function closeSettings() {
  const { sheet } = page.state;
  return sheet === undefined
    ? Promise.resolve()
    : backSettings(-sheet.depth);
}

/**
 * Open a tab, or go up one level when that tab already shows.
 *
 * @param tab - Tab that somebody pressed.
 * @returns A promise that resolves when settings reach their level.
 */
export function chooseTab(tab: Tab) {
  return page.state.sheet?.tab === tab
    ? backSettings(-1)
    : openSettings({ tab });
}
