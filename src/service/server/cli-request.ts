import { getIP } from "better-auth/api";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { Result } from "neverthrow";
import { saveRequest } from "#boundary/api-contract.ts";
import {
  cliAuthPath,
  cliDraftPath,
  cliPicturePath,
  cliRelease,
  cliReleasePath,
  editorPrefix,
  cliSessionPath,
  cliToken,
  cliTokenPrefix,
} from "#boundary/cli.ts";
import { MAX_UPLOAD_MB } from "#boundary/upload.ts";
import { maxDraftKb } from "#service/site-draft.ts";
import { createCliAuth } from "./cli-auth";
import {
  findCliSession,
  activeSession,
  readCliDraft,
  saveCliField,
} from "./cli-draft";
import { revokeCliSession } from "./cli-sessions";
import { database } from "./database";
import { answer, BROKEN, readJson, readBytes } from "./failures";
import { keepPicture } from "./pictures";
import { publish } from "./publish";
import { saveDraft } from "./sites";

const kbPerMb = 1000;
const maxReleaseKb = 1;
const applyRequest = saveRequest.extend({
  revision: cliRelease.shape.revision,
});
type Draw = (path: string) => Promise<Response>;

const noStore = { "cache-control": "private, no-store" };
const draftMethods = new Set([
  `GET ${cliDraftPath}`,
  `PUT ${cliDraftPath}`,
  `PATCH ${cliDraftPath}`,
  `POST ${cliPicturePath}`,
  `POST ${cliReleasePath}`,
  `DELETE ${cliSessionPath}`,
]);
const deviceMethods = new Set([
  `POST ${cliAuthPath}/device/code`,
  `POST ${cliAuthPath}/device/token`,
]);
let cliAuth: ReturnType<typeof createCliAuth> | undefined;
const decodeCookie = Result.fromThrowable(decodeURIComponent);

function refuse(status: number, message: string) {
  return Response.json({ message }, { status, headers: noStore });
}

function hasCliCookie(headers: Headers) {
  return (headers.get("cookie") ?? "").split(";").some((cookie) => {
    const val = cookie.slice(cookie.indexOf("=") + 1).trim();
    return decodeCookie(val)
      .unwrapOr(val)
      .replace(/^"/u, "")
      .startsWith(cliTokenPrefix);
  });
}

async function serveDraft(request: Request, path: string, draw: Draw) {
  const auth = request.headers.get("authorization") ?? "";
  const bearer = /^Bearer\s+(\S+)$/iu.exec(auth);
  const token = cliToken.safeParse(bearer?.[1]);
  if (!token.success) {
    return refuse(401, "Run wrap-me-in-x login.");
  }
  const ip = getIP(request, {
    advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } },
  });
  const { success } = await env.CLI_BEARER_LIMIT.limit({
    key: `${env.APP_ORIGIN}:cli-bearer:${ip ?? "unknown"}`,
  });
  if (!success) {
    return refuse(429, "Too many requests. Try again in a minute.");
  }
  const db = database();
  const session = await findCliSession(db, token.data);
  if (session === undefined) {
    return refuse(401, "Run wrap-me-in-x login.");
  }
  if (path === cliSessionPath) {
    await revokeCliSession(session.userId, session.id);
    return new Response(null, { status: 204, headers: noStore });
  }
  if (!token.data.startsWith(editorPrefix)) {
    return refuse(401, "Sign in again to approve editing.");
  }
  const guard = activeSession(db, session);
  const res = await answer<unknown>(
    Effect.gen(function* () {
      if (path === cliPicturePath) {
        const buf = yield* readBytes(request, MAX_UPLOAD_MB * kbPerMb);
        return yield* keepPicture(session.userId, new Uint8Array(buf));
      }
      if (path === cliReleasePath) {
        const { address, revision } = yield* readJson(
          request,
          cliRelease,
          maxReleaseKb,
        );
        return yield* publish(
          session.userId,
          { address, terminal: { revision, guard } },
          draw,
        );
      }
      if (request.method === "PATCH") {
        const { docs, revision } = yield* readJson(
          request,
          applyRequest,
          maxDraftKb,
        );
        return yield* saveDraft(session.userId, docs, {
          revision,
          guard,
        });
      }
      if (request.method === "GET") {
        return yield* readCliDraft(db, session);
      }
      return yield* saveCliField(db, session, request);
    }),
  );
  res.headers.set("cache-control", noStore["cache-control"]);
  return res;
}

/**
 * Apply terminal credential limits before browser routing.
 *
 * @param request - Incoming service request.
 * @param url - Request URL on our Studio origin.
 * @param draw - Render a page on this server for publication.
 * @returns A response or pending response, or undefined for browser routing.
 */
export function answerCli(request: Request, url: URL, draw: Draw) {
  const { pathname: path } = url;
  const { method, headers } = request;
  const auth = headers.get("authorization") ?? "";
  const key = `${method} ${path}`;
  const allowed = draftMethods.has(key);
  if (
    hasCliCookie(headers) ||
    (!allowed && auth.includes(cliTokenPrefix))
  ) {
    return refuse(403, "This terminal sign-in cannot use this route.");
  }
  if (allowed) {
    return serveDraft(request, path, draw).catch(() =>
      refuse(503, BROKEN),
    );
  }
  if (deviceMethods.has(key)) {
    cliAuth ??= createCliAuth(database(), {
      baseURL: env.APP_ORIGIN,
      secret: env.BETTER_AUTH_SECRET,
    });
    return cliAuth.handler(request).catch(() => refuse(503, BROKEN));
  }
  if (path.startsWith("/api/cli/")) {
    return refuse(404, "Unknown request.");
  }
  return undefined;
}
