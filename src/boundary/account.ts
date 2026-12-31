import { err, errAsync, ok, ResultAsync } from "neverthrow";
import { z } from "zod";
import type { ZodType } from "zod";
import { updateProfile } from "#lib/content/older-profile.ts";
import type { SiteDocuments } from "#lib/content/site.ts";
import {
  pictureAnswer,
  publishAnswer,
  refusal,
  saveAnswer,
  siteAnswer,
  takeDownAnswer,
} from "./api-contract";
import type { PictureAnswer } from "./api-contract";

/** Why our server refused, in words for a person. */
export interface Trouble {
  /** Response status, or 0 when no answer came. */
  status: number;
  message: string;
  code?: string | undefined;
}

const OFFLINE = { status: 0, message: "No connection. Try again." };
const BROKEN = "Something broke on our side. Try again in a minute.";

const storedDocs = z.looseObject({
  profile: z.preprocess(updateProfile, z.unknown()),
});
const own = siteAnswer.extend({
  changed: siteAnswer.shape.changed.default(false),
  runs: siteAnswer.shape.runs.default(false),
  notice: siteAnswer.shape.notice.default(null),
  docs: z.preprocess(
    (doc) => storedDocs.safeParse(doc).data ?? doc,
    z.custom<SiteDocuments>().nullable(),
  ),
});
const signIn = z.object({ url: z.url() });
const refused = refusal.partial().extend({
  code: z.string().optional(),
});

interface Message {
  method?: "PUT" | "POST" | "DELETE";
  /** Account that a window shows, which our server compares. */
  owner?: string | undefined;
  /** Documents for JSON, or bytes of a file. */
  body?: string | Uint8Array<ArrayBuffer> | undefined;
}

/**
 * Send a service request and validate its response.
 *
 * @param path - Service request path.
 * @param answer - Schema for a successful response.
 * @param msg - Optional method, account and body.
 * @returns Decoded response or a message for our studio.
 */
export function call<T>(
  path: string,
  answer: ZodType<T>,
  msg?: Message,
) {
  const type =
    typeof msg?.body === "string"
      ? "application/json"
      : "application/octet-stream";
  const headers = new Headers({ "content-type": type });
  if (msg?.owner !== undefined) {
    headers.set("x-account", msg.owner);
  }
  const init: RequestInit = {
    method: msg?.method ?? "GET",
    body: msg?.body ?? null,
    headers,
  };
  return ResultAsync.fromPromise(
    fetch(path, init).then(async (res) => {
      const doc: unknown = await res.json().catch(() => undefined);
      return { status: res.status, ok: res.ok, doc };
    }),
    (): Trouble => OFFLINE,
  ).andThen((res) => {
    const { status } = res;
    if (!res.ok) {
      const body = refused.safeParse(res.doc).data;
      return err<T, Trouble>({
        status,
        message: body?.message ?? BROKEN,
        code: body?.code,
      });
    }
    const { data } = answer.safeParse(res.doc);
    return data === undefined
      ? err<T, Trouble>({ status, message: BROKEN })
      : ok<T, Trouble>(data);
  });
}

/**
 * Read a signed-in account's site and draft.
 *
 * @param owner - Account ID shown in this window, if known.
 * @returns Site details or a request error. Draft is null before
 * a first save.
 */
export const readAccount = (owner?: string) =>
  call("/api/site", own, { owner });

/**
 * Save documents, unless another window saved newer ones.
 *
 * @param owner - Account that this window shows.
 * @param docs - Documents without pictures as data.
 * @param revision - Revision that this browser last saw.
 * @returns New revision, or a trouble with status 409 for a conflict.
 */
export const saveSite = (
  owner: string,
  docs: SiteDocuments,
  revision: number,
) =>
  call("/api/site", saveAnswer, {
    method: "PUT",
    owner,
    body: JSON.stringify({ docs, revision }),
  });

/**
 * Upload one picture that a canvas wrote.
 *
 * @param owner - Account that this window shows.
 * @param src - Picture as a base64 data address.
 * @returns Its path on our server with its size in pixels.
 */
export function uploadPicture(owner: string, src: string) {
  const [, data] = /^data:image\/\w+;base64,(.+)$/.exec(src) ?? [];
  if (data === undefined) {
    return errAsync<PictureAnswer, Trouble>({
      status: 400,
      message: "A picture cannot be read. Add it again.",
    });
  }
  const bytes = Uint8Array.from(atob(data), (el) => el.charCodeAt(0));
  return call("/api/pictures", pictureAnswer, {
    method: "POST",
    owner,
    body: bytes,
  });
}

/**
 * Show a saved site to everybody.
 *
 * @param owner - Account that this window shows.
 * @param address - Wanted address.
 * @returns Full address of a live page.
 */
export const publishSite = (owner: string, address: string) =>
  call("/api/site/publish", publishAnswer, {
    method: "POST",
    owner,
    body: JSON.stringify({ address }),
  });

/**
 * Hide a site from everybody.
 *
 * @param owner - Account that this window shows.
 * @returns Confirmation, or a trouble.
 */
export const takeDownSite = (owner: string) =>
  call("/api/site/publish", takeDownAnswer, {
    method: "DELETE",
    owner,
  });

/**
 * Request a GitHub sign-in URL for a Studio page.
 *
 * @param returnPath - Studio path to open after sign-in.
 * @returns GitHub URL on success, or a service or connection error.
 */
export const startSignIn = (
  returnPath: "/home" | "/device" = "/home",
) =>
  call("/api/auth/sign-in/social", signIn, {
    method: "POST",
    body: JSON.stringify({
      provider: "github",
      callbackURL: returnPath,
    }),
  });

/**
 * End this browser's session.
 *
 * @returns Confirmation, or a trouble.
 */
export const endSession = () =>
  call("/api/auth/sign-out", z.object({}), {
    method: "POST",
    body: "{}",
  });

/**
 * Request deletion of a signed-in account and its site.
 *
 * @param owner - Account ID to compare with this session.
 * @returns True on success, or a server or connection error.
 */
export const deleteUser = (owner: string) =>
  call(
    "/api/auth/delete-user",
    z.unknown().transform(() => true),
    {
      method: "POST",
      owner,
      body: "{}",
    },
  );
