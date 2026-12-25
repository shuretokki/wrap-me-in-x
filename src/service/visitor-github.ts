import { CALENDAR_FILE } from "#lib/content/calendar.ts";

/**
 * Match a public path to a site's calendar.
 *
 * @param path - Request pathname on our pages origin.
 * @returns Site address, or undefined for other paths.
 */
export function calendarAddress(path: string) {
  const address = /^\/([a-z\d-]+)\//.exec(path)?.[1];
  if (
    address === undefined ||
    path !== `/${address}/${CALENDAR_FILE}`
  ) {
    return undefined;
  }
  return address;
}
