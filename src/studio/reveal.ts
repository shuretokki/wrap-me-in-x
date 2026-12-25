import type { SettingsLevel } from "./groups";

/**
 * Bring a field into view and move focus to that field.
 *
 * Open any closed details that contain this field first.
 *
 * @param panel - Element that holds all fields.
 * @param name - Value of a field's `data-field` attribute.
 */
export function revealField(panel: HTMLElement, name: string) {
  const el = panel.querySelector<HTMLElement>(
    `[data-field="${CSS.escape(name)}"]`,
  );
  for (const part of panel.querySelectorAll("details")) {
    if (el !== null && part.contains(el) && el.parentElement !== part) {
      part.open = true;
    }
  }
  el?.scrollIntoView({ block: "center" });
  el?.focus({ preventScroll: true });
}

/**
 * Find a focus target when settings change levels.
 *
 * @param next - Active level or undefined for a closed card.
 * @param from - Level that was active before navigation.
 * @returns A selector for a title, tab, post or section button.
 */
export function settingsFocus(
  next?: SettingsLevel,
  from?: SettingsLevel,
) {
  const title = "[data-settings-title]";
  if (from === undefined) {
    return title;
  }
  if (next === undefined) {
    return `[data-settings-tab="${from.tab}"]`;
  }
  if (from.tab !== next.tab || next.group !== undefined) {
    return title;
  }
  const { postId, group } = from;
  if (group !== undefined && next.postId === postId) {
    return `[data-settings-section="${group}"]`;
  }
  return postId !== undefined && next.postId === undefined
    ? `[data-settings-post="${CSS.escape(postId)}"]`
    : title;
}
