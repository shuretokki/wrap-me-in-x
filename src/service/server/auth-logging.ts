import type { BetterAuthOptions } from "better-auth";
import { betterAuth } from "better-auth/minimal";

/**
 * Create a Better Auth service that logs fixed categories.
 *
 * If a request throws an unexpected error, catch that error before Better Call logs any details.
 *
 * @param options - Settings for a browser or terminal sign-in service.
 * @returns A sign-in service that returns HTTP 500 for unexpected request failures.
 */
export function createServiceAuth<
  const Options extends BetterAuthOptions,
>(options: Options) {
  const auth = betterAuth({
    ...options,
    logger: {
      log: (level) => {
        process.stderr.write(
          level === "error" ? "auth.error\n" : "auth.warning\n",
        );
      },
    },
    onAPIError: { ...options.onAPIError, throw: true },
  });
  return {
    ...auth,
    handler(req: Request) {
      return auth.handler(req).catch(() => {
        process.stderr.write("auth.request_failed\n");
        return new Response(null, {
          status: 500,
          statusText: "Internal Server Error",
        });
      });
    },
  };
}
