import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { cliClientId } from "#boundary/cli.ts";
import { database } from "./database";
import { cliSession, deviceCode, rateLimit } from "./schema";

const decisionWindowMs = 5 * 60 * 1000;
const decisionsPerWindow = 10;

/**
 * Record one browser decision while a device code is pending.
 *
 * @param accountId - Signed-in account ID.
 * @param code - Short code from a terminal.
 * @param decision - Approval or denial from this browser.
 * @returns Approval, denial, a missing code, or a rate limit refusal.
 */
export async function decideDevice(
  accountId: string,
  code: string,
  decision: "approved" | "denied",
) {
  const now = Date.now();
  const key = `cli-decision:${accountId}`;
  const cutoff = now - decisionWindowMs;
  const fresh = sql`${rateLimit.lastRequest} > ${cutoff}`;
  const db = database();
  const allowed = await db
    .insert(rateLimit)
    .values({
      id: crypto.randomUUID(),
      key,
      count: 1,
      lastRequest: now,
    })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`case when ${fresh}
          then ${rateLimit.count} + 1 else 1 end`,
        lastRequest: sql`case when ${fresh}
          then ${rateLimit.lastRequest} else ${now} end`,
      },
      setWhere: sql`not (${fresh})
        or ${rateLimit.count} < ${decisionsPerWindow}`,
    })
    .returning({ id: rateLimit.id });
  if (allowed.length === 0) {
    return "limited";
  }

  const changed = await db
    .update(deviceCode)
    .set({ status: decision, userId: accountId })
    .where(
      and(
        eq(deviceCode.userCode, code),
        eq(deviceCode.clientId, cliClientId),
        isNull(deviceCode.userId),
        eq(deviceCode.status, "pending"),
        gt(deviceCode.expiresAt, new Date()),
      ),
    )
    .returning({ id: deviceCode.id });
  return changed.length === 0 ? "missing" : decision;
}

/**
 * List active terminal sessions without including credentials.
 *
 * @param accountId - Signed-in account ID.
 * @returns Session IDs and dates, newest first, or an empty array.
 */
export function listCliSessions(accountId: string) {
  return database()
    .select({
      id: cliSession.id,
      createdAt: cliSession.createdAt,
      expiresAt: cliSession.expiresAt,
    })
    .from(cliSession)
    .where(
      and(
        eq(cliSession.userId, accountId),
        gt(cliSession.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(cliSession.createdAt));
}

/**
 * Revoke a terminal session only for its owning account.
 *
 * @param accountId - Signed-in account ID.
 * @param sessionId - Session ID selected for revocation.
 * @returns A deletion query. If no owned session matches, no rows change.
 */
export function revokeCliSession(accountId: string, sessionId: string) {
  return database()
    .delete(cliSession)
    .where(
      and(
        eq(cliSession.userId, accountId),
        eq(cliSession.id, sessionId),
      ),
    );
}
