import { ABOUT_FILE } from "#lib/content/crawl.ts";
import { keyFromSlug } from "#service/thread-address.ts";
import { calendarAddress } from "#service/visitor-github.ts";
import type { GithubConnection } from "./github";

type StoredFile = Pick<
  R2ObjectBody,
  "body" | "customMetadata" | "httpMetadata"
>;

interface Files {
  get(key: string): Promise<StoredFile | null>;
  head(key: string): Promise<Pick<R2Object, "customMetadata"> | null>;
}

interface VisitorSource {
  files: Files;
  findPage(
    address: string,
  ): Promise<{ published: string | null; userId: string } | undefined>;
  readGithub(userId: string): Promise<GithubConnection>;
}

const FOREVER = "public, max-age=31556952, immutable";
const HOUR = "public, max-age=3600";
const safe = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "strict-transport-security": "max-age=31536000",
  "permissions-policy":
    "camera=(), geolocation=(), microphone=(), payment=()",
};

export const changingFile = (body: BodyInit | null, type: string) =>
  new Response(body, {
    headers: { ...safe, "content-type": type, "cache-control": HOUR },
  });

const missing = () =>
  new Response("Nobody has a page here.", {
    status: 404,
    headers: { ...safe, "content-type": "text/plain" },
  });

async function sendFile(
  key: string,
  type: string | undefined,
  files: Files,
) {
  const file = await files.get(key);
  return file === null
    ? undefined
    : new Response(file.body, {
        headers: {
          ...safe,
          "content-type":
            type ??
            file.httpMetadata?.contentType ??
            "application/octet-stream",
          "cache-control": FOREVER,
          "content-security-policy": "default-src 'none'; sandbox",
        },
      });
}

function sendPageAt(
  pathname: string,
  method: string,
  source: VisitorSource,
) {
  const [, address, slug] =
    /^\/([a-z\d-]+)(?:\/([^/]+))?$/.exec(pathname) ?? [];
  if (address === undefined) {
    return undefined;
  }
  if (slug === ABOUT_FILE) {
    return sendAbout(address, method, source);
  }
  const key = slug === undefined ? undefined : keyFromSlug(slug);
  if (slug !== undefined && key === undefined) {
    return undefined;
  }
  return sendPage(address, source, key);
}

async function sendPage(
  address: string,
  source: VisitorSource,
  key?: string,
) {
  const row = await source.findPage(address);
  const name = row?.published ?? undefined;
  if (name === undefined) {
    return undefined;
  }
  const path = key === undefined ? name : `${name}/${key}`;
  const file = await source.files.get(`${path}.html`);
  if (file === null) {
    return undefined;
  }
  const { policy = "" } = file.customMetadata ?? {};
  return new Response(file.body, {
    headers: {
      ...safe,
      "content-type": "text/html; charset=utf-8",
      "content-usage": "train-ai=n",
      // an owner can take a page down, which must show at once.
      "cache-control": "no-cache",
      "content-security-policy": policy.replace(
        " https://api.github.com",
        "",
      ),
      "x-frame-options": "DENY",
    },
  });
}

async function sendAbout(
  address: string,
  method: string,
  source: VisitorSource,
) {
  const row = await source.findPage(address);
  if (row === undefined || row.published === null) {
    return missing();
  }
  const file = await source.files.get(`${row.published}/${ABOUT_FILE}`);
  if (file === null) {
    return missing();
  }
  const res = changingFile(
    method === "HEAD" ? null : file.body,
    "text/plain; charset=utf-8",
  );
  res.headers.set("content-usage", "train-ai=y");
  return res;
}

async function sendCalendar(
  address: string,
  method: string,
  source: VisitorSource,
) {
  const row = await source.findPage(address);
  if (row === undefined || row.published === null) {
    return missing();
  }
  const html = await source.files.head(`${row.published}.html`);
  if (html?.customMetadata?.["github"] === undefined) {
    return missing();
  }
  const conn = await source.readGithub(row.userId);
  if (conn.state !== "known" || conn.snapshot === undefined) {
    return missing();
  }
  const { login, calendar, counts, projects, events } = conn.snapshot;
  const repos = projects.repos.map((repo) => ({
    name: repo.name,
    html_url: repo.html_url,
    stargazers_count: repo.stargazers_count,
    description: repo.description,
    language: repo.language,
    pushed_at: repo.pushed_at,
    fork: repo.fork,
    archived: repo.archived,
  }));
  return changingFile(
    method === "HEAD"
      ? null
      : JSON.stringify({
          login,
          calendar,
          counts,
          projects: { repos, limited: projects.limited },
          events,
        }),
    "application/json",
  );
}

/**
 * Send a picture, a stylesheet or a script of somebody's page.
 *
 * @param path - Path of a request.
 * @param files - Store that holds published assets.
 * @returns File, or undefined when this path names none.
 */
export async function sendAsset(path: string, files: Files) {
  // scripts reach this point only when they belong to an older release.
  const file =
    /^\/(media\/[\w.-]+|_app\/\w+\/immutable\/[\w./-]+)$/.exec(
      path,
    )?.[1];
  if (file !== undefined) {
    return (await sendFile(file, undefined, files)) ?? missing();
  }
  const look = /^\/look\/(pages\/[\w-]+\/[\w-]+\.css)$/.exec(path)?.[1];
  if (look === undefined) {
    return undefined;
  }
  const css = await sendFile(look, "text/css; charset=utf-8", files);
  return css ?? missing();
}

/**
 * Answer a visitor of our address for people's pages.
 *
 * This address never reads who is signed in.
 *
 * @param request - Request of a visitor.
 * @param source - Published pages, assets and owner calendars.
 * @returns A page, summary, asset, calendar, or HTTP error response.
 */
export async function serveVisitor(
  request: Request,
  source: VisitorSource,
) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: safe });
  }
  const { pathname } = new URL(request.url);
  const addr = calendarAddress(pathname);
  if (addr !== undefined) {
    return sendCalendar(addr, request.method, source);
  }
  const asset = await sendAsset(pathname, source.files);
  if (asset !== undefined) {
    return asset;
  }
  const page = await sendPageAt(pathname, request.method, source);
  return page ?? missing();
}
