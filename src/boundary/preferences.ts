import { Result } from "neverthrow";

type Preference = "theme" | "movement" | `github:${string}`;

const read = Result.fromThrowable((key: Preference) =>
  localStorage.getItem(key),
);

/**
 * Read a stored browser preference.
 *
 * @param key - Preference to look up.
 * @returns Stored text, or null when nothing is stored or storage is blocked.
 */
export function readPreference(key: Preference) {
  return read(key).unwrapOr(null);
}

/**
 * Store a browser preference for later visits.
 *
 * @param key - Preference to change.
 * @param value - Text to store.
 * @returns Empty success, or an error when storage is blocked or full.
 */
export const writePreference = Result.fromThrowable(
  (key: Preference, value: string) => localStorage.setItem(key, value),
);

export const removePreference = Result.fromThrowable(
  (key: Preference) => localStorage.removeItem(key),
);

// apply stored colors before browsers render body content.
export const THEME_BOOTSTRAP =
  'try{const t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}';
