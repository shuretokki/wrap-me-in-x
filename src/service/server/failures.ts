import { Data, Effect } from "effect";
import type { ZodType } from "zod";
import { readCliBody } from "#boundary/cli.ts";
import { parseJson } from "#boundary/json.ts";

/** Something a person can put right. */
export class Refusal extends Data.TaggedError("Refusal")<{
  readonly status: 400 | 401 | 403 | 404 | 409 | 413 | 503;
  readonly message: string;
}> {}

/** Our database or file store did not answer. */
export class StoreError extends Data.TaggedError("StoreError")<{
  readonly cause: unknown;
}> {}

/**
 * Ask our database or file store for something.
 *
 * @param run - Starts one request.
 * @returns Its answer, or a `StoreError`.
 */
export function ask<T>(run: () => Promise<T>) {
  return Effect.tryPromise({
    try: run,
    catch: (cause) => new StoreError({ cause }),
  });
}

const BYTES_PER_KB = 1000;
const maxCliFormKb = 2;

/**
 * Read a URL-encoded form for terminal approval or revocation.
 *
 * @param request - Form submission from a signed-in browser.
 * @returns Fields on success. For read, size or encoding errors, return a status and message.
 */
export async function readCliForm(
  request: Request,
): Promise<
  | { form: URLSearchParams; status?: never; message?: never }
  | { status: number; message: string; form?: never }
> {
  const type = request.headers.get("content-type")?.split(";", 1)[0];
  if (
    type?.trim().toLowerCase() !== "application/x-www-form-urlencoded"
  ) {
    return { status: 415, message: "Submit this form from Studio." };
  }
  const body = await readCliBody(request.body, maxCliFormKb);
  if (body.isErr()) {
    return body.error === "too-large"
      ? { status: 413, message: "This form is too large." }
      : { status: 503, message: BROKEN };
  }
  return { form: new URLSearchParams(body.value) };
}

/**
 * Read bytes of a request, up to a limit.
 *
 * @param request - Request with a body.
 * @param maxKb - Largest body in kilobytes.
 * @returns Its bytes, or a refusal for a large or unsized body.
 */
export function readBytes(request: Request, maxKb: number) {
  const size = Number(request.headers.get("content-length") ?? "NaN");
  return Effect.gen(function* () {
    // a request without a length could fill our memory.
    if (!(size <= maxKb * BYTES_PER_KB)) {
      // an answer before a body ends would cut this connection.
      yield* ask(async () =>
        request.body?.pipeTo(new WritableStream()),
      );
      return yield* new Refusal({
        status: 413,
        message: "This is too large.",
      });
    }
    return yield* ask(() => request.arrayBuffer());
  });
}

/**
 * Read and check JSON of a request.
 *
 * @param request - Request with a JSON body.
 * @param schema - Validator for its content.
 * @param maxKb - Largest body in kilobytes.
 * @returns Checked content, or a refusal.
 */
export function readJson<T>(
  request: Request,
  schema: ZodType<T>,
  maxKb: number,
) {
  return Effect.gen(function* () {
    const buf = yield* readBytes(request, maxKb);
    const doc = parseJson(new TextDecoder().decode(buf), schema);
    return doc.isOk()
      ? doc.value
      : yield* new Refusal({
          status: 400,
          message: "This request is not complete.",
        });
  });
}

/** Tells a person that a fault is ours. */
export const BROKEN =
  "Something broke on our side. Try again in a minute.";

function explain(err: Refusal | StoreError) {
  if (err._tag === "Refusal") {
    const { status, message } = err;
    return Response.json({ message }, { status });
  }
  process.stderr.write("storage.request_failed\n");
  return Response.json({ message: BROKEN }, { status: 503 });
}

/**
 * Run an effect for one request and answer in JSON.
 *
 * @param effect - Work that ends in plain data.
 * @returns Data with status 200, or a message with a status that
 * fits its failure.
 */
export function answer<T>(
  effect: Effect.Effect<T, Refusal | StoreError>,
) {
  return Effect.runPromise(
    effect.pipe(
      Effect.match({
        onSuccess: (doc) => Response.json(doc),
        onFailure: explain,
      }),
    ),
  );
}
