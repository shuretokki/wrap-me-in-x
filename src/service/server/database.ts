import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";

let ready: ReturnType<typeof connect> | undefined;

const connect = () => drizzle(env.DB);

/**
 * Reach our database. A build has none, which is why this waits.
 *
 * @returns One connection that all requests share.
 */
export function database() {
  ready ??= connect();
  return ready;
}
