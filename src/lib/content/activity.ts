import type { GithubEvent } from "#boundary/github-events.ts";
import { githubUrl } from "#boundary/github-request.ts";
import type { IconName } from "#lib/icons/names.ts";

const DAY_MS = 86_400_000;
const ACTIVITY_WINDOW_DAYS = 30;
const MAX_ACTIVITY_ROWS = 15;

type Kind = Exclude<GithubEvent["kind"], "release">;

interface Row {
  id: string;
  date: string;
  repo: string;
  text: string;
  icon: IconName;
  url: string;
}

interface Group {
  repo: string;
  url: string;
  date: string;
  counts: Map<Kind, number>;
}

const words: Record<Kind, readonly [one: string, many: string]> = {
  push: ["push", "pushes"],
  openPull: ["pull request opened", "pull requests opened"],
  mergePull: ["pull request merged", "pull requests merged"],
  openIssue: ["issue opened", "issues opened"],
  closeIssue: ["issue closed", "issues closed"],
  comment: ["comment", "comments"],
};

// a row that mixes kinds shows an icon of its first match here.
const icons: Array<[Kind, IconName]> = [
  ["mergePull", "pull"],
  ["openPull", "pull"],
  ["push", "commit"],
  ["openIssue", "issue"],
  ["closeIssue", "issue"],
  ["comment", "comment"],
];

// two owners can use one name. Projects of others keep their owner.
function shortName(repo: string, user: string) {
  const start = `${user}/`.toLowerCase();
  return repo.toLowerCase().startsWith(start)
    ? repo.slice(start.length)
    : repo;
}

function newest(a: { date: string }, b: { date: string }) {
  return Date.parse(b.date) - Date.parse(a.date);
}

function groupRow(id: string, { counts, ...rest }: Group): Row {
  const parts = [...counts].map(
    ([kind, n]) => `${n} ${words[kind][n === 1 ? 0 : 1]}`,
  );
  const [, icon = "commit"] =
    icons.find(([kind]) => counts.has(kind)) ?? [];
  return { ...rest, id, icon, text: parts.join(", ") };
}

/**
 * Group public activity by UTC day and repository.
 *
 * If more than 15 rows qualify, select release rows first.
 *
 * @param events - Supported events from GitHub.
 * @param user - Account whose own projects go by a short name.
 * @param now - Time of this visit in milliseconds since epoch.
 * @returns Up to 15 rows from 30 days, newest first.
 */
export function activityRows(
  events: Array<GithubEvent>,
  user: string,
  now: number,
) {
  const releases: Array<Row> = [];
  const groups = new Map<string, Group>();
  const since = now - ACTIVITY_WINDOW_DAYS * DAY_MS;
  const seen = new Set<string>();

  for (const event of events.toSorted(newest)) {
    const at = Date.parse(event.date);
    if (!(at >= since && at <= now) || seen.has(event.id)) {
      continue;
    }
    seen.add(event.id);
    const repo = shortName(event.repo, user);
    if (event.kind === "release") {
      releases.push({
        id: `release:${event.id}`,
        date: event.date,
        repo,
        text: `Released ${event.tag}`,
        icon: "release",
        url: event.url,
      });
      continue;
    }
    const day = new Date(at).toISOString().slice(0, 10);
    const key = `${day}:${event.repo.toLowerCase()}`;
    const group = groups.get(key) ?? {
      repo,
      url: githubUrl(event.repo),
      date: event.date,
      counts: new Map<Kind, number>(),
    };
    const count = group.counts.get(event.kind) ?? 0;
    group.counts.set(event.kind, count + 1);
    groups.set(key, group);
  }

  const rows = [...groups].map(([id, group]) => groupRow(id, group));
  return [...releases, ...rows]
    .slice(0, MAX_ACTIVITY_ROWS)
    .sort(newest);
}
