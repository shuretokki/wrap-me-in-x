import { expect, test } from "bun:test";
import { parseGithubCalendar } from "../../src/boundary/github-calendar";
import {
  isCalendar,
  isGithubCalendar,
} from "../../src/lib/content/calendar";

const calendar = {
  totalContributions: 5,
  weeks: [
    {
      contributionDays: [
        { date: "2026-12-19", contributionLevel: "NONE" },
      ],
    },
    {
      contributionDays: [
        { date: "2026-12-20", contributionLevel: "FOURTH_QUARTILE" },
      ],
    },
  ],
};
const robin = {
  login: "Robin",
  contributionsCollection: { contributionCalendar: calendar },
};

test("compacts GraphQL weeks in day order", () => {
  const want = {
    login: "Robin",
    calendar: { total: 5, days: [0, 4], from: "2026-12-19" },
  };
  const own = parseGithubCalendar({ data: { viewer: robin } });
  const user = parseGithubCalendar({ data: { user: robin } });
  expect([own, user].map((res) => res.unwrapOr(null))).toMatchObject([
    want,
    want,
  ]);
});

test("rejects missing, repeated and out-of-order days", () => {
  for (const date of ["2026-12-21", "2026-12-19", "2026-12-18"]) {
    const weeks = [
      ...calendar.weeks.slice(0, 1),
      { contributionDays: [{ date, contributionLevel: "NONE" }] },
    ];
    const user = {
      login: "Robin",
      contributionsCollection: {
        contributionCalendar: { ...calendar, weeks },
      },
    };
    expect(parseGithubCalendar({ data: { user } }).isErr()).toBe(true);
  }
});

test("checks both login and calendar in a published file", () => {
  const graph = { total: 5, days: [0, 4], from: "2026-12-19" };
  expect(isGithubCalendar({ login: "Robin", calendar: graph })).toBe(
    true,
  );
  expect(isGithubCalendar({ login: "git/hub", calendar: graph })).toBe(
    false,
  );
  expect(isGithubCalendar({ login: "Robin" })).toBe(false);
  expect(isGithubCalendar(graph)).toBe(false);
});

const fits = (length: number) =>
  isCalendar({
    total: 0,
    days: Array.from({ length }, () => 0),
    from: "2025-12-21",
  });

test("holds 53 whole weeks and no more", () => {
  expect([371, 372].map(fits)).toEqual([true, false]);
});

test("refuses GraphQL errors and invalid calendars", () => {
  const res = parseGithubCalendar({
    data: { viewer: robin },
    errors: [{ message: "Failed" }],
  });
  expect(res.isErr()).toBe(true);
  for (const doc of [
    { total: 1, days: [5], from: "2026-12-01" },
    { total: 1, days: [], from: "2026-12-01" },
    { total: -1, days: [2], from: "2026-12-01" },
    { total: 1, days: [2], from: "2026-02-30" },
  ]) {
    expect(isCalendar(doc)).toBe(false);
  }
});
