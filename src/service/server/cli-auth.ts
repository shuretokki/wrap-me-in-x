import type { BetterAuthOptions } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { deviceAuthorization } from "better-auth/plugins/device-authorization";
import type { DeviceAuthorizationGrant } from "better-auth/plugins/device-authorization";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import {
  cliAuthPath,
  cliClientId,
  cliTokenPrefix,
  readCliBody,
} from "#boundary/cli.ts";
import { createServiceAuth } from "./auth-logging";
import { BROKEN } from "./failures";
import {
  account,
  cliSession,
  deviceCode,
  rateLimit,
  user,
  verification,
} from "./schema";

const sessionLifetimeSec = 30 * 24 * 60 * 60;
const codeWindowSec = 5 * 60;
const browserDefaultWindowSec = 10;
const codesPerWindow = 5;
const pollIntervalSec = 5;
const pollsPerMinute = 20;
const maxDeviceRequestKb = 2;
const noGrantOverride = () => undefined;

// cleanup in Better Auth uses its longest configured window.
export const browserRateLimit = {
  storage: "database",
  window: codeWindowSec,
  customRules: {
    "/**": (_req, rule) => {
      if (rule.window !== codeWindowSec) {
        return rule;
      }
      return { ...rule, window: browserDefaultWindowSec };
    },
  },
} satisfies NonNullable<BetterAuthOptions["rateLimit"]>;

/**
 * Configure device codes with a separate store for terminal sessions.
 *
 * @param database - Store for accounts, device codes and terminal sessions.
 * @param config - Studio origin and sign-in secret.
 * @returns A service with code issuance and redemption endpoints.
 */
export function createCliAuth<T>(
  database: BaseSQLiteDatabase<"async", T>,
  config: { baseURL: string; secret: string },
) {
  const auth = createServiceAuth({
    ...config,
    basePath: cliAuthPath,
    database: drizzleAdapter(database, {
      provider: "sqlite",
      schema: {
        account,
        deviceCode,
        rateLimit,
        session: cliSession,
        user,
        verification,
      },
    }),
    session: {
      expiresIn: sessionLifetimeSec,
      disableSessionRefresh: true,
    },
    databaseHooks: {
      session: {
        create: {
          before: async ({ token }) => ({
            data: { token: `${cliTokenPrefix}${token}` },
          }),
        },
      },
    },
    plugins: [
      deviceAuthorization<DeviceAuthorizationGrant>({
        expiresIn: `${codeWindowSec}s`,
        interval: `${pollIntervalSec}s`,
        verificationUri: "/device",
        validateClient: (id) => id === cliClientId,
        grant: {
          requestSchemaFields: {},
          deviceCodeSchemaFields: {},
          authorizeRequest({ request: req }) {
            if (req.user_id !== undefined || req.scope !== undefined) {
              return Promise.reject(
                new APIError("BAD_REQUEST", {
                  error: "invalid_request",
                }),
              );
            }
            return undefined;
          },
          getVerificationContext: noGrantOverride,
          assertSessionRedemption: noGrantOverride,
        },
      }),
    ],
    rateLimit: {
      enabled: true,
      storage: "database",
      customRules: {
        "/device/code": { window: codeWindowSec, max: codesPerWindow },
        "/device/token": { window: 60, max: pollsPerMinute },
      },
    },
    advanced: {
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
  });
  return {
    ...auth,
    async handler(req: Request) {
      if (req.method !== "POST") {
        return auth.handler(req);
      }
      const body = await readCliBody(req.body, maxDeviceRequestKb);
      if (body.isErr()) {
        const large = body.error === "too-large";
        return Response.json(
          large ? { error: "invalid_request" } : { message: BROKEN },
          {
            status: large ? 413 : 503,
            headers: { "cache-control": "private, no-store" },
          },
        );
      }
      const headers = new Headers(req.headers);
      headers.delete("content-length");
      return auth.handler(
        new Request(req.url, {
          method: req.method,
          headers,
          body: body.value,
        }),
      );
    },
  };
}
