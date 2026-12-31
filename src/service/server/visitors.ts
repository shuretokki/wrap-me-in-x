import { ABOUT_FILE } from "#lib/content/crawl.ts";
import { keyFromSlug } from "#service/thread-address.ts";
import { calendarAddress } from "#service/visitor-github.ts";
import type { GithubConnection } from "./github";
import { isVisit } from "./visits";

type StoredFile = Pick<
  R2ObjectBody,
  "body" | "customMetadata" | "httpMetadata"
>;

interface Files {
  get(key: string): Promise<StoredFile | null>;
  head(key: string): Promise<Pick<R2Object, "customMetadata"> | null>;
}

interface VisitorSource {
  renderMissingPage(): string;
  files: Files;
  findPage(
    address: string,
  ): Promise<
    { id: string; published: string | null; userId: string } | undefined
  >;
  isPublic(name: string): Promise<boolean>;
  readGithub(userId: string): Promise<GithubConnection>;
  onVisit(siteId: string): void;
}

const FOREVER = "public, max-age=31556952, immutable";
const HOUR = "public, max-age=3600";
const NEVER = "private, no-store";
const safe = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "strict-transport-security": "max-age=31536000",
  "permissions-policy":
    "camera=(), geolocation=(), microphone=(), payment=()",
};

const missingHeaders = {
  ...safe,
  "cache-control": NEVER,
  "x-robots-tag": "noindex",
  vary: "Sec-Fetch-Dest, Accept",
};

export const changingFile = (body: BodyInit | null, type: string) =>
  new Response(body, {
    headers: { ...safe, "content-type": type, "cache-control": HOUR },
  });

const missingText = (head = false) =>
  new Response(head ? null : "Nobody has a page here.", {
    status: 404,
    headers: { ...missingHeaders, "content-type": "text/plain" },
  });

function missing(req: Request, src: VisitorSource) {
  const types = req.headers.get("accept") ?? "";
  const html = types
    .toLowerCase()
    .split(",")
    .some((type) => type.split(";")[0]?.trim() === "text/html");
  const head = req.method === "HEAD";
  if (!html && req.headers.get("sec-fetch-dest") !== "document") {
    return missingText(head);
  }
  return new Response(head ? null : src.renderMissingPage(), {
    status: 404,
    headers: {
      ...missingHeaders,
      "content-type": "text/html; charset=utf-8",
      "content-security-policy":
        "default-src 'none'; style-src 'self'; img-src 'self'; " +
        "font-src 'self'; " +
        "base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      "x-frame-options": "DENY",
    },
  });
}

async function sendFile(
  key: string,
  files: Files,
  { type, cache = FOREVER }: { type?: string; cache?: string } = {},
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
          "cache-control": cache,
          "content-security-policy": "default-src 'none'; sandbox",
        },
      });
}

function sendPageAt(req: Request, path: string, src: VisitorSource) {
  const [, address, slug] =
    /^\/([a-z\d-]+)(?:\/([^/]+))?$/.exec(path) ?? [];
  if (address === undefined) {
    return undefined;
  }
  if (slug === ABOUT_FILE) {
    return sendAbout(address, req.method, src);
  }
  const key = slug === undefined ? undefined : keyFromSlug(slug);
  if (slug !== undefined && key === undefined) {
    return undefined;
  }
  return sendPage(req, src, { address, key });
}

async function sendPage(
  req: Request,
  src: VisitorSource,
  { address, key }: { address: string; key: string | undefined },
) {
  const row = await src.findPage(address);
  if (row === undefined || row.published === null) {
    return undefined;
  }
  const name = row.published;
  const path = key === undefined ? name : `${name}/${key}`;
  const file = await src.files.get(`${path}.html`);
  if (file === null) {
    return undefined;
  }
  const { policy = "" } = file.customMetadata ?? {};
  const res = new Response(file.body, {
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
  if (isVisit(req, address)) {
    src.onVisit(row.id);
  }
  return res;
}

async function sendAbout(
  address: string,
  method: string,
  source: VisitorSource,
) {
  const row = await source.findPage(address);
  if (row === undefined || row.published === null) {
    return undefined;
  }
  const file = await source.files.get(`${row.published}/${ABOUT_FILE}`);
  if (file === null) {
    return undefined;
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
    return undefined;
  }
  const html = await source.files.head(`${row.published}.html`);
  if (html?.customMetadata?.["github"] === undefined) {
    return undefined;
  }
  const conn = await source.readGithub(row.userId);
  if (conn.state !== "known" || conn.snapshot === undefined) {
    return undefined;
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
 * Read which uploaded picture a path names.
 *
 * @param path - Path of a request.
 * @returns Name of a picture, or undefined for any other path.
 */
export const pictureName = (path: string) =>
  /^\/media\/([\w.-]+)$/.exec(path)?.[1];

/**
 * Send a picture to its owner, and leave no copy in a browser.
 *
 * @param name - Name of a picture.
 * @param files - Store that holds pictures.
 * @param own - Whether this picture belongs to who asks.
 * @returns Picture, or a 404 answer that says nothing about it.
 */
export async function sendOwnPicture(
  name: string,
  files: Files,
  own: boolean,
) {
  const res = own
    ? await sendFile(`media/${name}`, files, { cache: NEVER })
    : undefined;
  return res ?? missingText();
}

/**
 * Send a stylesheet or a script of somebody's page.
 *
 * @param path - Path of a request.
 * @param files - Store that holds published assets.
 * @returns File, or undefined when this path names none.
 */
export async function sendAsset(path: string, files: Files) {
  // scripts reach this point only when they belong to an older release.
  const file = /^\/(_app\/\w+\/immutable\/[\w./-]+)$/.exec(path)?.[1];
  if (file !== undefined) {
    return (await sendFile(file, files)) ?? missingText();
  }
  const look = /^\/look\/(pages\/[\w-]+\/[\w-]+\.css)$/.exec(path)?.[1];
  if (look === undefined) {
    return undefined;
  }
  const css = await sendFile(look, files, {
    type: "text/css; charset=utf-8",
  });
  return css ?? missingText();
}

/**
 * Lead from a page's report address to our report form.
 *
 * @param pathname - Path on our address of all pages.
 * @param appOrigin - Address that holds our report form.
 * @returns Redirect to a filled form, or undefined for other paths.
 */
export function leadToReport(pathname: string, appOrigin: string) {
  const address = /^\/([a-z0-9-]+)\/report\/?$/i.exec(pathname)?.[1];
  if (address === undefined) {
    return undefined;
  }
  return new Response(null, {
    status: 302,
    headers: {
      ...safe,
      location: `${appOrigin}/report?page=${address.toLowerCase()}`,
      "x-robots-tag": "noindex",
    },
  });
}

/**
 * Answer a visitor of our address for people's pages.
 *
 * This address never reads who is signed in.
 *
 * @param request - Request of a visitor.
 * @param source - Published files, owner calendars and visit callback.
 * @returns A page, summary, asset, calendar, or HTTP error response.
 */
export async function serveVisitor(
  request: Request,
  source: VisitorSource,
) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: safe });
  }
  const res = await findVisitorFile(request, source);
  return res === undefined || res.status === 404
    ? missing(request, source)
    : res;
}

async function findVisitorFile(req: Request, src: VisitorSource) {
  const { pathname: path } = new URL(req.url);
  const addr = calendarAddress(path);
  if (addr !== undefined) {
    return sendCalendar(addr, req.method, src);
  }
  const pic = pictureName(path);
  if (pic !== undefined) {
    return (await src.isPublic(pic))
      ? sendFile(`media/${pic}`, src.files, { cache: NEVER })
      : undefined;
  }
  const asset = await sendAsset(path, src.files);
  if (asset !== undefined) {
    return asset;
  }
  return sendPageAt(req, path, src);
}
