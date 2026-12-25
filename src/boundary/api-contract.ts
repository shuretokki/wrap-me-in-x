import { z } from "zod";
import {
  GITHUB_LOGIN_PATTERN,
  MAX_CALENDAR_DAYS,
  MAX_LEVEL,
} from "../lib/content/calendar.ts";

const count = z.int().nonnegative();

/** Why our server refused, in words for a person. */
export const refusal = z.object({ message: z.string() });

export const siteAnswer = z.object({
  owner: z.string(),
  docs: z.unknown().meta({
    description:
      "Saved documents, or null before a first save. An older draft can lack newer fields.",
  }),
  revision: count,
  address: z.string().nullable(),
  published: z.boolean(),
  /** Address that holds people's pages, without a path. */
  pages: z.url(),
  github: z.discriminatedUnion("state", [
    z.object({ state: z.literal("none") }),
    z.object({ state: z.literal("known"), login: z.string() }),
    z.object({ state: z.literal("unavailable") }),
  ]),
});

export const saveRequest = z.strictObject({
  docs: z.unknown(),
  /** Revision that a browser last saw, or 0 before a first save. */
  revision: count,
});
export const saveAnswer = z.object({ revision: count });

export const pictureAnswer = z.object({
  src: z.string(),
  width: z.int().positive(),
  height: z.int().positive(),
});

export const publishRequest = z.strictObject({
  address: z.string().max(100),
});
export const publishAnswer = z.object({ url: z.url() });
export const takeDownAnswer = z.object({ published: z.literal(false) });

const event = { id: z.string(), date: z.string(), repo: z.string() };

export const githubAnswer = z.object({
  login: z.string().regex(GITHUB_LOGIN_PATTERN),
  calendar: z.object({
    total: count,
    /** One level from 0 to 4 per day, oldest first. */
    days: z
      .array(z.int().min(0).max(MAX_LEVEL))
      .min(1)
      .max(MAX_CALENDAR_DAYS),
    from: z.iso.date(),
  }),
  counts: z.object({
    followers: count,
    following: count,
    public_repos: count.optional(),
  }),
  projects: z.object({
    repos: z.array(
      z.object({
        name: z.string(),
        html_url: z.url(),
        stargazers_count: count,
        description: z.string().nullable(),
        language: z.string().nullable(),
        homepage: z.string().nullable(),
        created_at: z.string(),
        pushed_at: z.string().nullable(),
        fork: z.boolean(),
        archived: z.boolean(),
      }),
    ),
    limited: z.boolean(),
  }),
  events: z.array(
    z.discriminatedUnion("kind", [
      z.object({
        ...event,
        kind: z.literal("release"),
        url: z.url(),
        tag: z.string(),
      }),
      z.object({
        ...event,
        kind: z.enum([
          "push",
          "openPull",
          "mergePull",
          "openIssue",
          "closeIssue",
          "comment",
        ]),
      }),
    ]),
  ),
});

export type SiteAnswer = z.infer<typeof siteAnswer>;
export type SaveAnswer = z.infer<typeof saveAnswer>;
export type PictureAnswer = z.infer<typeof pictureAnswer>;
export type PublishAnswer = z.infer<typeof publishAnswer>;
export type TakeDownAnswer = z.infer<typeof takeDownAnswer>;
export type GithubAnswer = z.infer<typeof githubAnswer>;
