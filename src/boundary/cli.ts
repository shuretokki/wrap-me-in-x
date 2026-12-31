import { err, ok, ResultAsync } from "neverthrow";
import type { Result } from "neverthrow";
import { z } from "zod";
import { profileSchema } from "#lib/content/schema.ts";

export const cliClientId = "wrap-me-in-x-editor";
export const cliPicturePath = "/api/cli/pictures";
export const cliReleasePath = "/api/cli/release";
export const cliRelease = z.strictObject({
  address: z.string().max(100),
  revision: z.int().positive(),
});
export const cliAuthPath = "/api/cli/auth";
export const cliDraftPath = "/api/cli/draft";
export const cliSessionPath = "/api/cli/session";
export const deviceGrant =
  "urn:ietf:params:oauth:grant-type:device_code";
export const cliTokenPrefix = "wmx_cli_";
export const editorPrefix = `${cliTokenPrefix}edit_`;
export const cliToken = z
  .string()
  .regex(/^wmx_cli_(?:edit_)?[A-Za-z0-9]{32}$/u);
export const userCode = z.string().regex(/^[A-HJ-NP-Z2-9]{8}$/u);

export const profileField = z.enum([
  "name",
  "handle",
  "bio",
  "location",
  "since",
  "cv",
]);
export const draftChange = z.strictObject({
  field: profileField,
  value: z.string(),
  revision: z.int().positive(),
});
export const cliDraft = z.object({
  docs: z.record(z.string(), z.unknown()).nullable(),
  revision: z.int().nonnegative(),
});

async function decodeBody(
  body: ReadableStream<Uint8Array> | null,
  maxKb: number,
): Promise<Result<string, "too-large">> {
  if (body === null) {
    return ok("");
  }
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const limit = maxKb * 1000;
  let size = 0;
  let text = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) {
        return ok(text + decoder.decode());
      }
      size += chunk.value.byteLength;
      if (size > limit) {
        void reader.cancel().catch(() => undefined);
        return err("too-large");
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

/**
 * Decode a stream within a byte limit, even without a length header.
 *
 * @param body - Incoming request or response stream.
 * @param maxKb - Largest body in kilobytes.
 * @returns A result with decoded text or empty text for an absent stream.
 * If a stream exceeds its limit, return `too-large`.
 * If reading fails, return `unreadable`.
 */
export function readCliBody(
  body: ReadableStream<Uint8Array> | null,
  maxKb: number,
): ResultAsync<string, "too-large" | "unreadable"> {
  return ResultAsync.fromPromise(
    decodeBody(body, maxKb),
    (): "unreadable" => "unreadable",
  ).andThen((res) => res);
}

/**
 * Check a profile edit against its Studio field schema.
 *
 * @param field - Editable profile field.
 * @param value - Text supplied by a person.
 * @returns A parse result with text, undefined for a cleared field, or a validation error.
 */
export function checkProfileField(
  field: z.infer<typeof profileField>,
  value: string,
) {
  if (field === "cv" && value !== "") {
    return z.url({ protocol: /^https$/u }).safeParse(value);
  }
  return profileSchema.shape[field].safeParse(value);
}
