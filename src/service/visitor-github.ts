import { CALENDAR_FILE } from "../lib/content/calendar";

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

/**
 * Check whether a published tab can show this calendar.
 *
 * @param publishedLogin - Login in published HTML metadata, if present.
 * @param login - Login from a connected account.
 * @returns True when both logins identify one account.
 */
export function matchesPublishedLogin(
  publishedLogin?: string,
  login?: string,
) {
  return (
    login !== undefined &&
    publishedLogin?.toLowerCase() === login.toLowerCase()
  );
}
