import { ResultAsync } from "neverthrow";
import {
  GITHUB_LOGIN_HEADER,
  isGithubCalendar,
} from "#lib/content/calendar.ts";
import type { GithubCalendar } from "#lib/content/calendar.ts";
import {
  isGithubProject,
  isGithubProjectTotals,
  isGithubRepo,
} from "./github";
import type { GithubProject, GithubRepo } from "./github";
import type { GithubEvent } from "./github-events";
import { isDate, isGithubUrl } from "./github-request";

export interface GithubSnapshot<
  Project = GithubProject,
> extends GithubCalendar {
  counts: { public_repos?: number | undefined };
  projects: { repos: Array<Project>; limited: boolean };
  events: Array<GithubEvent>;
}

export const OWNER_GITHUB_PATH = "/api/github";
const calendars = new Map<
  string,
  Promise<GithubCalendar | undefined>
>();

interface EventFields {
  id?: unknown;
  date?: unknown;
  repo?: unknown;
  kind?: unknown;
  url?: unknown;
  tag?: unknown;
}

interface SnapshotFields {
  counts?: unknown;
  projects?: unknown;
  events?: unknown;
}

const PLAIN_KINDS: ReadonlySet<unknown> = new Set([
  "push",
  "openPull",
  "mergePull",
  "openIssue",
  "closeIssue",
  "comment",
]);

function isEvent(doc: unknown): doc is GithubEvent {
  if (typeof doc !== "object" || doc === null) {
    return false;
  }
  const { id, date, repo, kind, url, tag }: EventFields = doc;
  const known =
    kind === "release"
      ? isGithubUrl(url) && typeof tag === "string"
      : PLAIN_KINDS.has(kind);
  return (
    known &&
    typeof id === "string" &&
    isDate(date) &&
    typeof repo === "string"
  );
}

function isProjectPage(
  doc: unknown,
): doc is GithubSnapshot["projects"] {
  return (
    typeof doc === "object" &&
    doc !== null &&
    "repos" in doc &&
    Array.isArray(doc.repos) &&
    doc.repos.every(isGithubProject) &&
    "limited" in doc &&
    typeof doc.limited === "boolean"
  );
}

function isGithubSnapshot(doc: unknown): doc is GithubSnapshot {
  if (typeof doc !== "object" || doc === null) {
    return false;
  }
  const { counts, projects, events }: SnapshotFields = doc;
  return (
    isGithubCalendar(doc) &&
    isGithubProjectTotals(counts) &&
    isProjectPage(projects) &&
    Array.isArray(events) &&
    events.every(isEvent)
  );
}

export function isOwnerGithub(
  doc: unknown,
): doc is GithubSnapshot<GithubRepo> {
  return (
    isGithubSnapshot(doc) && doc.projects.repos.every(isGithubRepo)
  );
}

async function readSnapshot<T>(
  path: string,
  matches: (doc: unknown) => doc is T,
  headers: HeadersInit = {},
) {
  const res = await ResultAsync.fromPromise(
    fetch(path, { headers }).then(async (reply) => {
      if (reply.status === 404) {
        return null;
      }
      const doc: unknown = reply.ok ? await reply.json() : undefined;
      return matches(doc) ? doc : undefined;
    }),
    String,
  );
  return res.unwrapOr(undefined);
}

export function readGithubSnapshot(path: string) {
  return readSnapshot(path, isGithubSnapshot);
}

export function readOwnerGithub(login: string) {
  return readSnapshot(OWNER_GITHUB_PATH, isOwnerGithub, {
    [GITHUB_LOGIN_HEADER]: login,
  });
}

export function readFolderCalendar(path: string) {
  const req =
    calendars.get(path) ??
    readSnapshot(path, isGithubCalendar).then(
      (doc) => doc ?? undefined,
    );
  calendars.set(path, req);
  return req;
}
