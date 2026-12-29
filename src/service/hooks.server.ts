import type { Handle } from "@sveltejs/kit/hooks";
import { env, waitUntil } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { Effect } from "effect";
import { render } from "svelte/server";
import { cliToken, editorPrefix } from "#boundary/cli.ts";
import { pagesMissingCopy } from "#lib/components/missing-copy.ts";
import MissingPage from "#lib/components/MissingPage.svelte";
import {
  MISSING_STYLE_PATH,
  missingShell,
} from "#service/missing-shell.ts";
import { frontCrawl } from "#service/server/front-crawl.ts";
import { hostedCrawl } from "#service/server/hosted-crawl.ts";
import { auth } from "./server/auth";
import { findCliSession } from "./server/cli-draft";
import { answerCli } from "./server/cli-request";
import { database } from "./server/database";
import { readGithub } from "./server/github-source";
import { isOwn, isPublic } from "./server/pictures";
import { site } from "./server/schema";
import { serveCover } from "./server/video-cover.ts";
import { isHidden } from "./server/visibility";
import {
  changingFile,
  leadToReport,
  pictureName,
  sendAsset,
  sendOwnPicture,
  serveVisitor,
} from "./server/visitors";
import { countVisit } from "./server/visits";
import missingStyle from "#styles/missing/page.css?inline";
import font from "@fontsource-variable/inter/index.css?inline";

const POLICY = "content-security-policy";
const REPORT_PATH = /^\/report\/?$/;
const HOME_PATH = /^\/home\/?$/;
const accountFormPath = /^\/(?:account|device)\/?$/;

function serveMissingStyle({ method: verb }: Request, path: string) {
  if (path !== MISSING_STYLE_PATH || !["GET", "HEAD"].includes(verb)) {
    return undefined;
  }
  return changingFile(
    verb === "HEAD" ? null : font + missingStyle,
    "text/css; charset=utf-8",
  );
}

function renderMissingPage() {
  const { title, message: msg, action: label } = pagesMissingCopy;
  const { body } = render(MissingPage, {
    props: {
      title,
      message: msg,
      href: new URL("/studio", env.APP_ORIGIN).href,
      label,
    },
  });
  return missingShell(title, body);
}

function refuse(status: number, message: string) {
  return Response.json({ message }, { status });
}

function protect(res: Response, path: string) {
  res.headers.set("x-content-type-options", "nosniff");
  res.headers.set("x-frame-options", "SAMEORIGIN");
  res.headers.set("referrer-policy", "strict-origin-when-cross-origin");
  const policy = res.headers.get(POLICY);
  if (
    policy !== null &&
    (REPORT_PATH.test(path) || accountFormPath.test(path))
  ) {
    res.headers.set(
      POLICY,
      policy.replace(/form-action [^;]*/, "form-action 'self'"),
    );
  }
  if (policy !== null && path.startsWith("/studio")) {
    // our studio places things with styles that scripts write.
    const loose = policy
      .replace(/style-src [^;]*/, "style-src 'self' 'unsafe-inline'")
      .replace(/img-src [^;]*/, "img-src 'self' data: blob:");
    // our editor needs a same-origin frame to preview a draft.
    const shell = /^\/studio\/?$/.test(path);
    const csp = shell
      ? loose.replace(/frame-src [^;]*/, "frame-src 'self'")
      : loose;
    res.headers.set(POLICY, csp);
  } else if (policy !== null && HOME_PATH.test(path)) {
    res.headers.set(
      POLICY,
      policy.replace(/img-src [^;]*/, "img-src 'self' data: blob:"),
    );
  }
  return res;
}

function fromElsewhere(request: Request) {
  const reads = request.method === "GET" || request.method === "HEAD";
  return !reads && request.headers.get("origin") !== env.APP_ORIGIN;
}

const serveOwnFile = (url: URL, method: string) =>
  frontCrawl(url, method) ?? sendAsset(url.pathname, env.FILES);

// answers that need nobody to be signed in.
async function answerEarly(request: Request, url: URL) {
  if (
    url.pathname.startsWith("/cover/") &&
    (url.origin === env.APP_ORIGIN || url.origin === env.PAGES_ORIGIN)
  ) {
    return serveCover(request, () => caches.open("video-covers"));
  }
  if (url.origin === env.PAGES_ORIGIN) {
    const other =
      serveMissingStyle(request, url.pathname) ??
      leadToReport(url.pathname, env.APP_ORIGIN) ??
      hostedCrawl(url, request.method);
    if (other !== undefined) {
      return other;
    }
    return serveVisitor(request, {
      renderMissingPage,
      files: env.FILES,
      findPage: (address) =>
        database()
          .select({
            id: site.id,
            published: site.published,
            userId: site.userId,
          })
          .from(site)
          .where(eq(site.address, address))
          .get(),
      isPublic,
      readGithub: (id) => Effect.runPromise(readGithub(id, true)),
      onVisit: (id) => {
        waitUntil(
          Effect.runPromise(
            Effect.suspend(() => countVisit(database(), id)),
          ).catch(() =>
            Effect.runPromise(
              Effect.logWarning("Could not record a page visit."),
            ),
          ),
        );
      },
    });
  }
  if (url.origin !== env.APP_ORIGIN) {
    return refuse(404, "Unknown address.");
  }
  if (url.pathname.startsWith("/api/auth/")) {
    return auth().handler(request);
  }
  return serveOwnFile(url, request.method);
}

// a picture for its owner, or a refusal.
async function answerPerson(
  request: Request,
  path: string,
  user: App.Locals["user"],
) {
  const pic = pictureName(path);
  if (pic !== undefined) {
    const own = user !== undefined && (await isOwn(pic, user.id));
    return sendOwnPicture(pic, env.FILES, own);
  }
  if (path.startsWith("/api/") && user === undefined) {
    return refuse(401, "Sign in first.");
  }
  // an old tab can still show somebody who signed out.
  const shown = request.headers.get("x-account") ?? user?.id;
  if (shown !== user?.id) {
    return refuse(409, "Another account signed in. Reload this page.");
  }
  return undefined;
}

// default route types describe static builds, which omit hosted pages.
function publicationRoute(id: string | null) {
  return id === "/[address]/[[thread]]";
}

async function terminalRequest({
  event,
  resolve,
}: Parameters<Handle>[0]) {
  const { request, url, locals } = event;
  const bearer = request.headers.get("authorization") ?? "";
  if (
    event.isSubRequest &&
    publicationRoute(event.route.id) &&
    bearer.startsWith(`Bearer ${editorPrefix}`)
  ) {
    const token = cliToken.safeParse(bearer.slice("Bearer ".length));
    const session = token.success
      ? await findCliSession(database(), token.data)
      : undefined;
    if (session === undefined) {
      return refuse(401, "Sign in first.");
    }
    locals.user = { id: session.userId, name: "" };
    return protect(await resolve(event), url.pathname);
  }
  return answerCli(request, url, (path) =>
    event.fetch(path, {
      credentials: "omit",
      redirect: "error",
      headers: { authorization: bearer },
    }),
  );
}

const answer: Handle = async ({ event, resolve }) => {
  const { request, url, locals } = event;
  if (url.origin === env.APP_ORIGIN) {
    const res = await terminalRequest({ event, resolve });
    if (res !== undefined) {
      return res;
    }
  }
  const early = await answerEarly(request, url);
  if (early !== undefined) {
    return early;
  }
  if (fromElsewhere(request)) {
    return refuse(403, "This request came from another site.");
  }
  // neither page depends on who asks.
  if (url.pathname === "/" || REPORT_PATH.test(url.pathname)) {
    return protect(await resolve(event), url.pathname);
  }
  const session = await auth().api.getSession({
    headers: request.headers,
  });
  locals.user = session?.user;
  const reply = await answerPerson(request, url.pathname, locals.user);
  if (reply !== undefined) {
    return reply;
  }
  return protect(await resolve(event), url.pathname);
};

export const handle: Handle = async (input) => {
  const res = await answer(input);
  if (!isHidden(input.event.url.origin, env)) {
    return res;
  }
  // answers from a cache have fixed headers.
  const hidden = new Response(res.body, res);
  hidden.headers.set("x-robots-tag", "noindex");
  return hidden;
};
