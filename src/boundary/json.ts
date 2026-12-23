import { err, ok, Result } from "neverthrow";
import type { ZodType } from "zod";

/**
 * Parse and validate JSON at its input boundary.
 *
 * @param source - JSON text.
 * @param schema - Validator for this content type.
 * @returns Validated content or a syntax or validation error.
 */
export function parseJson<T>(source: string, schema: ZodType<T>) {
  const read = Result.fromThrowable(
    () => schema.safeParse(JSON.parse(source)),
    () => "Invalid JSON syntax",
  );
  return read().andThen((val) =>
    val.success ? ok(val.data) : err(val.error.message),
  );
}
