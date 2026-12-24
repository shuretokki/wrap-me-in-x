const format = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/**
 * Write a project date as a short month and day.
 *
 * @param date - ISO date without a time.
 * @returns Text such as "Dec 21".
 */
export function shortDay(date: string) {
  return format.format(new Date(date));
}
