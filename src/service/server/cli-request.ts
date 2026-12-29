import { getIP } from "better-auth/api";
import { env } from "cloudflare:workers";
import { Result } from "neverthrow";
import {
  cliAuthPath,
  cliDraftPath,
  cliSessionPath,
  cliToken,
  cliTokenPrefix,
} from "#boundary/cli.ts";
import { createCliAuth } from "./cli-auth";
import {
  findCliSession,
  readCliDraft,
  saveCliField,
} from "./cli-draft";
import { revokeCliSession } from "./cli-sessions";
import { database } from "./database";
import { answer, BROKEN } from "./failures";

const noStore = { "cache-control": "private, no-store" };
const draftMethods = new Set([
  `GET ${cliDraftPath}`,
  `PUT ${cliDraftPath}`,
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

async function serveDraft(
  request: Request,
  path: string,
  auth: string,
) {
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
  const effect =
    request.method === "GET"
      ? readCliDraft(db, session)
      : saveCliField(db, session, request);
  const res = await answer<unknown>(effect);
  res.headers.set("cache-control", noStore["cache-control"]);
  return res;
}

/**
 * Apply terminal credential limits before browser routing.
 *
 * @param request - Incoming service request.
 * @param url - Request URL on our Studio origin.
 * @returns A response or pending response, or undefined for browser routing.
 */
export function answerCli(request: Request, url: URL) {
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
    return serveDraft(request, path, auth).catch(() =>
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
