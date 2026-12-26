import { lte, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { Clock, Effect } from "effect";
import { ask, Refusal } from "./failures";
import { heldAddress } from "./schema";

const ADDRESS_HOLD_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Renew a person's address hold and clear expired holds.
 *
 * @param db - Store for sites and address holds.
 * @param userId - Person closing their account.
 * @returns Completion of both writes, or a store error.
 */
export const holdAddress = Effect.fnUntraced(function* <T>(
  db: BaseSQLiteDatabase<"async", T>,
  userId: string,
) {
  const now = yield* Clock.currentTimeMillis;
  yield* ask(() =>
    db.delete(heldAddress).where(lte(heldAddress.until, new Date(now))),
  );
  yield* ask(() =>
    db.run(sql`
      insert into ${heldAddress} (address, "until")
      select address, ${now + ADDRESS_HOLD_MS} from site
      where user_id = ${userId} and address is not null
      on conflict (address) do update
      set "until" = max("until", excluded."until")
    `),
  );
});

/**
 * Build a condition usable inside a publish update.
 *
 * @param siteId - ID of a site that wants this address.
 * @param address - Checked address.
 * @param now - Time of this check in milliseconds.
 * @returns SQL that allows a free address or its existing owner.
 */
export function freeAddressCondition(
  siteId: string,
  address: string,
  now: number,
) {
  return sql`
    not exists (select 1 from site where address = ${address}
      and id <> ${siteId})
    and (
      not exists (select 1 from ${heldAddress} where address = ${address}
        and "until" > ${now})
      or exists (select 1 from site where address = ${address}
        and id = ${siteId})
    )
  `;
}

/**
 * Refuse an address held for another site.
 *
 * @param db - Store for sites and address holds.
 * @param siteId - ID of a site that wants this address.
 * @param address - Checked address.
 * @returns A successful check, a conflict, or a store error.
 */
export const checkAddressFree = Effect.fnUntraced(function* <T>(
  db: BaseSQLiteDatabase<"async", T>,
  siteId: string,
  address: string,
) {
  const now = yield* Clock.currentTimeMillis;
  const free = freeAddressCondition(siteId, address, now);
  const rows = yield* ask(() => db.all(sql`select 1 where ${free}`));
  if (rows.length === 0) {
    return yield* new Refusal({
      status: 409,
      message: "Somebody already has this address. Try another one.",
    });
  }
});
