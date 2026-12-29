import { getRequestEvent } from "$app/server";
import type { ValidateUserInfoSource } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { sveltekitCookies } from "better-auth/svelte-kit";
import { env } from "cloudflare:workers";
import { count, gt } from "drizzle-orm";
import { Effect } from "effect";
import { revokeGrant } from "#boundary/github-grant.ts";
import { refuseNewcomer, refuseStranger } from "./admission";
import { createServiceAuth } from "./auth-logging";
import { browserRateLimit } from "./cli-auth";
import { database } from "./database";
import { BROKEN } from "./failures";
import { leave } from "./leave";
import {
  account,
  rateLimit,
  session,
  user,
  verification,
} from "./schema";

function revoke(
  userId: string,
  accountId: string,
  signal: AbortSignal,
) {
  return auth()
    .api.getAccessToken({ body: { accountId, userId } })
    .then(({ accessToken }) =>
      revokeGrant(
        {
          clientId: env.GITHUB_CLIENT_ID,
          clientSecret: env.GITHUB_CLIENT_SECRET,
        },
        accessToken,
        signal,
      ),
    );
}

function beforeDelete(person: { id: string }, req?: Request) {
  // hooks.server.ts makes this check for our own routes only.
  if (req?.headers.get("x-account") !== person.id) {
    return Promise.reject(
      new APIError("CONFLICT", {
        message: "Another account signed in. Reload this page.",
      }),
    );
  }
  return Effect.runPromise(
    leave(
      {
        db: database(),
        files: env.FILES,
        revoke: (id, signal) => revoke(person.id, id, signal),
      },
      person.id,
    ).pipe(
      Effect.mapError(
        () => new APIError("SERVICE_UNAVAILABLE", { message: BROKEN }),
      ),
    ),
  );
}

const countSince = (time: Date) =>
  database()
    .select({ people: count() })
    .from(user)
    .where(gt(user.createdAt, time))
    .get()
    .then((row) => row?.people ?? 0);

const checkPerson = async (person: {
  source: ValidateUserInfoSource;
}) =>
  refuseStranger(
    env.TEST_VERSION === "on" ? env.OWNER_GITHUB_ID : "",
    person.source,
  ) ?? (await refuseNewcomer(person.source, countSince));

const unavailable = () =>
  Response.json({ message: BROKEN }, { status: 503 });

function create() {
  const service = createServiceAuth({
    appName: "Wrap Me in X",
    baseURL: env.APP_ORIGIN,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(database(), {
      provider: "sqlite",
      schema: { account, rateLimit, session, user, verification },
    }),
    emailAndPassword: { enabled: env.LOCAL_SIGN_IN === "on" },
    disabledPaths: [
      "/get-access-token",
      "/refresh-token",
      "/delete-user/callback",
    ],
    user: {
      deleteUser: { enabled: true, beforeDelete },
      validateUserInfo: checkPerson,
    },
    socialProviders: {
      github: {
        clientId: env.GITHUB_CLIENT_ID,
        clientSecret: env.GITHUB_CLIENT_SECRET,
      },
    },
    account: { encryptOAuthTokens: true },
    onAPIError: { errorURL: `${env.APP_ORIGIN}/sign-in` },
    // passes a longer session on to a browser.
    plugins: [sveltekitCookies(getRequestEvent)],
    rateLimit: browserRateLimit,
    advanced: {
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
  });
  return {
    ...service,
    handler(req: Request) {
      const reply = service.handler(req);
      const path = new URL(req.url).pathname;
      if (req.method !== "POST" || path !== "/api/auth/delete-user") {
        return reply;
      }
      return reply.then(
        (res) => (res.status === 500 ? unavailable() : res),
        unavailable,
      );
    },
  };
}

let ready: ReturnType<typeof create> | undefined;

/**
 * Reach our sign-in service. A build has no secrets for it.
 *
 * @returns One service that all requests share.
 */
export function auth() {
  ready ??= create();
  return ready;
}
