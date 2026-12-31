import { sql } from "drizzle-orm";
import {
  sqliteTable,
  text,
  integer,
  index,
  primaryKey,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" })
    .default(false)
    .notNull(),
  image: text("image"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
});

function sessionTable<T extends "session" | "cli_session">(name: T) {
  return sqliteTable(
    name,
    {
      id: text("id").primaryKey(),
      expiresAt: integer("expires_at", {
        mode: "timestamp_ms",
      }).notNull(),
      token: text("token").notNull().unique(),
      createdAt: integer("created_at", { mode: "timestamp_ms" })
        .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
        .notNull(),
      updatedAt: integer("updated_at", { mode: "timestamp_ms" })
        .$onUpdate(() => /* @__PURE__ */ new Date())
        .notNull(),
      ipAddress: text("ip_address"),
      userAgent: text("user_agent"),
      userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    },
    (table) => [index(`${name}_userId_idx`).on(table.userId)],
  );
}

export const session = sessionTable("session");
export const cliSession = sessionTable("cli_session");

export const deviceCode = sqliteTable(
  "device_code",
  {
    id: text("id").primaryKey(),
    deviceCode: text("device_code").notNull(),
    userCode: text("user_code").notNull(),
    userId: text("user_id").references(() => user.id, {
      onDelete: "cascade",
    }),
    expiresAt: integer("expires_at", {
      mode: "timestamp_ms",
    }).notNull(),
    status: text("status").notNull(),
    lastPolledAt: integer("last_polled_at", { mode: "timestamp_ms" }),
    pollingInterval: integer("polling_interval"),
    clientId: text("client_id"),
    scope: text("scope"),
  },
  (t) => [
    uniqueIndex("device_code_device_code_unique").on(t.deviceCode),
    uniqueIndex("device_code_user_code_unique").on(t.userCode),
  ],
);

export const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", {
      mode: "timestamp_ms",
    }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", {
      mode: "timestamp_ms",
    }),
    scope: text("scope"),
    password: text("password"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index("account_userId_idx").on(table.userId)],
);

export const github = sqliteTable("github", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  accountId: text("account_id")
    .notNull()
    .references(() => account.id, { onDelete: "cascade" }),
  login: text("login"),
  snapshot: text("snapshot"),
  readAt: integer("read_at", { mode: "timestamp_ms" }).notNull(),
});

export const verification = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", {
      mode: "timestamp_ms",
    }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index("verification_identifier_idx").on(table.identifier),
  ],
);

export const rateLimit = sqliteTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: integer("last_request").notNull(),
});

/** One person's site: a saved draft, and a page that visitors see. */
export const site = sqliteTable("site", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  address: text("address").unique(),
  /** Checked documents as JSON. */
  draft: text("draft").notNull(),
  /** Grows with each save, which shows a browser that it is behind. */
  revision: integer("revision").notNull(),
  /** Grows with each publish and take down, so an old one stops. */
  generation: integer("generation").notNull().default(0),
  /** File names of a published page, or nothing while it is private. */
  published: text("published"),
  publishedRevision: integer("published_revision"),
  notice: text("notice"),
});

export const visit = sqliteTable(
  "visit",
  {
    siteId: text("site_id")
      .notNull()
      .references(() => site.id, { onDelete: "cascade" }),
    /** Use YYYY-MM-DD in UTC for date range queries. */
    day: text("day").notNull(),
    visits: integer("visits").notNull(),
  },
  (table) => [primaryKey({ columns: [table.siteId, table.day] })],
);

export const report = sqliteTable(
  "report",
  {
    id: text("id").primaryKey(),
    address: text("address").notNull(),
    userId: text("user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    kind: text("kind").notNull(),
    details: text("details").notNull(),
    name: text("name"),
    email: text("email"),
    createdAt: integer("created_at", {
      mode: "timestamp_ms",
    }).notNull(),
    closedAt: integer("closed_at", { mode: "timestamp_ms" }),
    outcome: text("outcome"),
    reason: text("reason"),
  },
  (table) => [
    index("report_closed_at_idx").on(table.closedAt),
    index("report_created_at_idx").on(table.createdAt),
  ],
);

export const block = sqliteTable("block", {
  githubId: text("github_id").primaryKey(),
  reason: text("reason").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const heldAddress = sqliteTable("held_address", {
  address: text("address").primaryKey(),
  until: integer("until", { mode: "timestamp_ms" }).notNull(),
});

export const picture = sqliteTable(
  "picture",
  {
    name: text("name").primaryKey(),
    /** Older uploads use their file name as their fingerprint. */
    fingerprint: text("fingerprint").unique(),
    unusedSince: integer("unused_since", { mode: "timestamp_ms" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Size in bytes. */
    size: integer("size").notNull(),
    /** Whether a last published page shows it. */
    published: integer("published", { mode: "boolean" })
      .notNull()
      .default(false),
  },
  (table) => [index("picture_user_idx").on(table.userId)],
);
