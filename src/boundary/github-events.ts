import {
  GITHUB_PAGE_SIZE,
  isDate,
  isGithubUrl,
  requestGithub,
} from "./github-request";

type EventAction =
  | { kind: "release"; url: string; tag: string }
  | {
      kind:
        | "push"
        | "openPull"
        | "mergePull"
        | "openIssue"
        | "closeIssue"
        | "comment";
    };

export type GithubEvent = EventAction & {
  id: string;
  date: string;
  repo: string;
};

interface EventReply {
  id?: unknown;
  created_at?: unknown;
  repo?: unknown;
  type?: unknown;
  payload?: unknown;
  public?: unknown;
}

interface EventPayload {
  action?: unknown;
  release?: unknown;
  ref?: unknown;
  before?: unknown;
  head?: unknown;
  pull_request?: unknown;
}

interface ReleaseReply {
  tag_name?: unknown;
  html_url?: unknown;
}

function pushKind({
  ref,
  before,
  head,
}: EventPayload): "push" | undefined {
  const zero = /^0{40}$/;
  const branch =
    typeof ref === "string" && ref.startsWith("refs/heads/");
  const created = typeof before === "string" && zero.test(before);
  const deleted = typeof head === "string" && zero.test(head);
  return branch && (created || deleted) ? undefined : "push";
}

function pullKind({
  action,
  pull_request: pr,
}: EventPayload): "openPull" | "mergePull" | undefined {
  if (action === "opened") {
    return "openPull";
  }
  const merged =
    typeof pr === "object" &&
    pr !== null &&
    "merged" in pr &&
    pr.merged === true;
  return action === "merged" || (action === "closed" && merged)
    ? "mergePull"
    : undefined;
}

function eventKind(
  type: unknown,
  payload: EventPayload,
): Exclude<EventAction["kind"], "release"> | undefined {
  const { action } = payload;
  switch (type) {
    case "PushEvent":
      return pushKind(payload);
    case "PullRequestEvent":
      return pullKind(payload);
    case "IssuesEvent":
      if (action === "opened") {
        return "openIssue";
      }
      return action === "closed" ? "closeIssue" : undefined;
    case "CommitCommentEvent":
    case "IssueCommentEvent":
    case "PullRequestReviewCommentEvent":
      return action === "created" ? "comment" : undefined;
    default:
      return undefined;
  }
}

function releaseAction({
  action,
  release,
}: EventPayload): EventAction | undefined {
  if (
    action !== "published" ||
    typeof release !== "object" ||
    release === null
  ) {
    return undefined;
  }
  const { tag_name: tag, html_url: url }: ReleaseReply = release;
  return typeof tag === "string" && isGithubUrl(url)
    ? { kind: "release", tag, url }
    : undefined;
}

function eventAction(
  type: unknown,
  payload: EventPayload,
): EventAction | undefined {
  if (type === "ReleaseEvent") {
    return releaseAction(payload);
  }
  const kind = eventKind(type, payload);
  return kind === undefined ? undefined : { kind };
}

function eventRepoName(repo: unknown) {
  return typeof repo === "object" &&
    repo !== null &&
    "name" in repo &&
    typeof repo.name === "string"
    ? repo.name
    : undefined;
}

function readEvent(doc: unknown): GithubEvent | undefined {
  if (typeof doc !== "object" || doc === null) {
    return undefined;
  }
  const raw: EventReply = doc;
  const { id, created_at: date, repo, type, payload } = raw;
  const name = eventRepoName(repo);
  if (
    raw.public === false ||
    typeof id !== "string" ||
    name === undefined ||
    !isDate(date) ||
    typeof payload !== "object" ||
    payload === null
  ) {
    return undefined;
  }
  const action = eventAction(type, payload);
  return action === undefined
    ? undefined
    : { id, date, repo: name, ...action };
}

function isArray(doc: unknown): doc is Array<unknown> {
  return Array.isArray(doc);
}

/**
 * Read one page of public events when a GitHub panel opens.
 *
 * @param user - GitHub user name.
 * @param token - Optional server credential.
 * @returns Up to 100 supported public events, or a failure message.
 */
export function readGithubEvents(user: string, token?: string) {
  const login = encodeURIComponent(user.toLowerCase());
  const path = `${login}/events/public?per_page=${GITHUB_PAGE_SIZE}`;
  return requestGithub(path, isArray, token).map((docs) =>
    docs.slice(0, GITHUB_PAGE_SIZE).flatMap((doc) => {
      if (
        token !== undefined &&
        (typeof doc !== "object" ||
          doc === null ||
          !("public" in doc) ||
          doc.public !== true)
      ) {
        return [];
      }
      return readEvent(doc) ?? [];
    }),
  );
}
