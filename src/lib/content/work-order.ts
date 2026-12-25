// a page loads this file, which must stay free of our schemas.
export const MAX_PINNED = 4;

/**
 * Place up to four pins first and keep owner order in each group.
 *
 * @param work - Posts in owner order.
 * @returns Each post with its visible pin state, in display order.
 */
export function orderWork<T extends { pinned?: boolean | undefined }>(
  work: ReadonlyArray<T>,
) {
  const pins: Array<{ entry: T; pinned: boolean }> = [];
  const rest: typeof pins = [];
  for (const entry of work) {
    if (entry.pinned === true && pins.length < MAX_PINNED) {
      pins.push({ entry, pinned: true });
    } else {
      rest.push({ entry, pinned: false });
    }
  }
  return [...pins, ...rest];
}
