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
  return parseJsonWithIssues(source, schema).mapErr((err) =>
    typeof err === "string" ? err : err.message,
  );
}

/**
 * Preserve field paths for each schema issue.
 *
 * @param source - JSON text.
 * @param schema - Validator for this content type.
 * @returns Checked content, a syntax message, or schema issues.
 */
export function parseJsonWithIssues<T>(
  source: string,
  schema: ZodType<T>,
) {
  const read = Result.fromThrowable(
    () => {
      const val: unknown = JSON.parse(source);
      return schema.safeParse(val);
    },
    (): string => "Invalid JSON syntax",
  );
  return read().andThen((doc) =>
    doc.success ? ok(doc.data) : err(doc.error),
  );
}
