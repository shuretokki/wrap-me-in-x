import { err, errAsync, ok, ResultAsync } from "neverthrow";
import { z } from "zod";
import type { ZodType } from "zod";
import type { SiteDocuments } from "../lib/content/site";

/** Why our server refused, in words for a person. */
export interface Trouble {
  /** Response status, or 0 when no answer came. */
  status: number;
  message: string;
}

const OFFLINE = { status: 0, message: "No connection. Try again." };
const BROKEN = "Something broke on our side. Try again in a minute.";

const refusal = z.object({ message: z.string() });
const own = z.object({
  owner: z.string(),
  docs: z.custom<SiteDocuments>().nullable(),
  revision: z.int(),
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
const revised = z.object({ revision: z.int() });
const link = z.object({ url: z.url() });
const picture = z.object({
  src: z.string(),
  width: z.int(),
  height: z.int(),
});

interface Message {
  method: "PUT" | "POST" | "DELETE";
  /** Account that a window shows, which our server compares. */
  owner?: string | undefined;
  /** Documents for JSON, or bytes of a file. */
  body?: string | Uint8Array<ArrayBuffer> | undefined;
}

function call<T>(path: string, answer: ZodType<T>, msg?: Message) {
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
      const message = refusal.safeParse(res.doc).data?.message;
      return err<T, Trouble>({ status, message: message ?? BROKEN });
    }
    const { data } = answer.safeParse(res.doc);
    return data === undefined
      ? err<T, Trouble>({ status, message: BROKEN })
      : ok<T, Trouble>(data);
  });
}

/**
 * Read what a signed-in person has saved.
 *
 * @returns Their site, or a trouble with status 401 for a guest.
 */
export const readAccount = () => call("/api/site", own);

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
  call("/api/site", revised, {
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
    return errAsync<z.infer<typeof picture>, Trouble>({
      status: 400,
      message: "A picture cannot be read. Add it again.",
    });
  }
  const bytes = Uint8Array.from(atob(data), (el) => el.charCodeAt(0));
  return call("/api/pictures", picture, {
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
  call("/api/site/publish", link, {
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
  call("/api/site/publish", z.object({}), {
    method: "DELETE",
    owner,
  });

/**
 * Start signing in with GitHub.
 *
 * @returns Address on GitHub to open next.
 */
export const startSignIn = () =>
  call("/api/auth/sign-in/social", link, {
    method: "POST",
    body: JSON.stringify({
      provider: "github",
      callbackURL: "/studio",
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
