import { env } from "cloudflare:workers";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { betterAuth } from "better-auth/minimal";
import { sveltekitCookies } from "better-auth/svelte-kit";
import { getRequestEvent } from "$app/server";
import { database } from "./database";
import {
  account,
  rateLimit,
  session,
  user,
  verification,
} from "./schema";

const create = () =>
  betterAuth({
    appName: "Wrap Me in X",
    baseURL: env.APP_ORIGIN,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(database(), {
      provider: "sqlite",
      schema: { account, rateLimit, session, user, verification },
    }),
    emailAndPassword: { enabled: env.LOCAL_SIGN_IN === "on" },
    disabledPaths: ["/get-access-token", "/refresh-token"],
    socialProviders: {
      github: {
        clientId: env.GITHUB_CLIENT_ID,
        clientSecret: env.GITHUB_CLIENT_SECRET,
      },
    },
    account: { encryptOAuthTokens: true },
    // passes a longer session on to a browser.
    plugins: [sveltekitCookies(getRequestEvent)],
    rateLimit: { storage: "database" },
    advanced: {
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
  });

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
