import { and, eq, notExists } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { Effect } from "effect";
import { ask, Refusal } from "./failures";
import { account, block } from "./schema";

/**
 * Match a signed-in person to a configured GitHub account.
 *
 * @param db - Store for connected accounts.
 * @param userId - Local account ID from a session.
 * @param ownerGithubId - Configured GitHub ID, or empty text.
 * @returns Owner match, or a store error. An empty owner ID gives false.
 */
export function runsSetup<T>(
  db: BaseSQLiteDatabase<"async", T>,
  userId: string,
  ownerGithubId: string,
) {
  if (ownerGithubId === "") {
    return Effect.succeed(false);
  }
  return ask(() =>
    db
      .select({ id: account.id })
      .from(account)
      .where(
        and(
          eq(account.userId, userId),
          eq(account.providerId, "github"),
          eq(account.accountId, ownerGithubId),
        ),
      )
      .limit(1)
      .all(),
  ).pipe(Effect.map((rows) => rows.length > 0));
}

function blocksFor<T>(db: BaseSQLiteDatabase<"async", T>, id: string) {
  return db
    .select({ reason: block.reason })
    .from(block)
    .innerJoin(account, eq(account.accountId, block.githubId))
    .where(
      and(eq(account.providerId, "github"), eq(account.userId, id)),
    );
}

/**
 * Guard publication inside its final database update.
 *
 * @param db - Store for accounts and blocks.
 * @param userId - Local account ID from a session.
 * @returns SQL condition that excludes blocked accounts.
 */
export function mayPublish<T>(
  db: BaseSQLiteDatabase<"async", T>,
  userId: string,
) {
  return notExists(blocksFor(db, userId));
}

/**
 * Refuse publication for a blocked GitHub account.
 *
 * @param db - Store for accounts and blocks.
 * @param userId - Local account ID from a session.
 * @param contact - Optional address where people can ask for help.
 * @returns Completion, a refusal with a reason, or a store error.
 */
export const checkPublishingBlock = Effect.fnUntraced(function* <T>(
  db: BaseSQLiteDatabase<"async", T>,
  userId: string,
  contact: string,
) {
  const [row] = yield* ask(() => blocksFor(db, userId).limit(1).all());
  if (row !== undefined) {
    const help = contact === "" ? "" : ` Contact us at ${contact}.`;
    const text = `This account can't publish. Reason: ${row.reason}`;
    return yield* new Refusal({
      status: 403,
      message: `${text}${help}`,
    });
  }
});
