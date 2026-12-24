const options = [
  { year: "numeric" },
  { year: "numeric", month: "short" },
  { month: "short", day: "numeric" },
  { year: "numeric", month: "short", day: "numeric" },
] as const;
const formats = options.map(
  (el) => new Intl.DateTimeFormat("en", { ...el, timeZone: "UTC" }),
);

/**
 * Write a year, a month or a day in few words.
 *
 * @param date - Year, optionally with a month and a day.
 * @returns Text such as "2025", "May 2025" or "Dec 21". A day from
 * another year keeps its year.
 */
export function shortDay(date: string) {
  const parts = date.split("-").length;
  const old =
    parts === 3 && !date.startsWith(`${new Date().getFullYear()}-`);
  return formats[old ? 3 : parts - 1]?.format(new Date(date)) ?? date;
}
