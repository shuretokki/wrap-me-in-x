import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { database } from "./database";
import { site } from "./schema";

const FOREVER = "public, max-age=31556952, immutable";
const safe = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "strict-transport-security": "max-age=31536000",
  "permissions-policy":
    "camera=(), geolocation=(), microphone=(), payment=()",
};

const missing = () =>
  new Response("Nobody has a page here.", {
    status: 404,
    headers: { ...safe, "content-type": "text/plain" },
  });

async function sendFile(key: string, type: string | undefined) {
  const file = await env.FILES.get(key);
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

async function sendPage(address: string) {
  const row = await database()
    .select({ published: site.published })
    .from(site)
    .where(eq(site.address, address))
    .get();
  const name = row?.published ?? undefined;
  if (name === undefined) {
    return undefined;
  }
  const file = await env.FILES.get(`${name}.html`);
  return file === null
    ? undefined
    : new Response(file.body, {
        headers: {
          ...safe,
          "content-type": "text/html; charset=utf-8",
          // an owner can take a page down, which must show at once.
          "cache-control": "no-cache",
          "content-security-policy":
            file.customMetadata?.["policy"] ?? "",
          "x-frame-options": "DENY",
        },
      });
}

/**
 * Send a picture, a stylesheet or a script of somebody's page.
 *
 * @param path - Path of a request.
 * @returns File, or undefined when this path names none.
 */
export async function sendAsset(path: string) {
  // scripts reach this point only when they belong to an older release.
  const file =
    /^\/(media\/[\w.-]+|_app\/\w+\/immutable\/[\w./-]+)$/.exec(
      path,
    )?.[1];
  if (file !== undefined) {
    return (await sendFile(file, undefined)) ?? missing();
  }
  const look = /^\/look\/(pages\/[\w-]+\/[\w-]+\.css)$/.exec(path)?.[1];
  return look === undefined
    ? undefined
    : ((await sendFile(look, "text/css; charset=utf-8")) ?? missing());
}

/**
 * Answer a visitor of our address for people's pages.
 *
 * This address never reads who is signed in.
 *
 * @param request - Request of a visitor.
 * @returns Published page, one of its files, or a missing page.
 */
export async function serveVisitor(request: Request) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: safe });
  }
  const { pathname } = new URL(request.url);
  const asset = await sendAsset(pathname);
  if (asset !== undefined) {
    return asset;
  }
  const address = /^\/([a-z\d-]+)$/.exec(pathname)?.[1];
  return (
    (address === undefined ? undefined : await sendPage(address)) ??
    missing()
  );
}
