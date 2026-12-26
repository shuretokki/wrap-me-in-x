import { fail } from "@sveltejs/kit";
import type { RequestEvent } from "@sveltejs/kit";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { checkReport, REPORT_MISSING } from "#service/report-form.ts";
import { database } from "#service/server/database.ts";
import { ask, BROKEN, readBytes } from "#service/server/failures.ts";
import { submitReport } from "#service/server/report-submission.ts";

const MAX_FORM_BODY_KB = 32;

/**
 * Prepare a public report form for a visitor.
 *
 * @param event - Request URL and response headers.
 * @returns Prefilled address and our optional contact.
 */
export const load = (
  event: Pick<RequestEvent, "setHeaders" | "url">,
) => {
  event.setHeaders({ "cache-control": "private, no-store" });
  return {
    address: event.url.searchParams.get("page") ?? "",
    contact: env.CONTACT_EMAIL,
  };
};

async function readForm(req: Request) {
  const type = req.headers.get("content-type") ?? "";
  const form = readBytes(req, MAX_FORM_BODY_KB).pipe(
    Effect.flatMap((body) =>
      ask(() =>
        new Response(body, {
          headers: { "content-type": type },
        }).formData(),
      ),
    ),
  );
  return Effect.runPromise(Effect.result(form));
}

/** Accept reports from visitors without reading a session. */
export const actions = {
  default: async ({ request }: { request: Request }) => {
    const res = await readForm(request);
    if (res._tag === "Failure") {
      const err = res.failure;
      return err._tag === "Refusal"
        ? fail(err.status, { problem: err.message })
        : fail(400, { problem: "We couldn't read this form." });
    }
    const read = (field: string) => {
      const val = res.success.get(field);
      return typeof val === "string" ? val : "";
    };
    const values = {
      address: read("address"),
      kind: read("kind"),
      details: read("details"),
      name: read("name"),
      email: read("email"),
      accurate: read("accurate"),
    };
    const { submission, errors } = checkReport(
      values,
      env.PAGES_ORIGIN,
    );
    if (submission === undefined) {
      return fail(400, { values, errors });
    }
    const saved = await Effect.runPromise(
      Effect.result(submitReport(database(), submission)),
    );
    if (saved._tag === "Failure") {
      return fail(503, { values, problem: BROKEN });
    }
    switch (saved.success) {
      case "missing":
        return fail(400, {
          values,
          errors: { address: REPORT_MISSING },
        });
      case "limited":
        return fail(429, { values, limited: true });
      default:
        return { sent: true, hasEmail: submission.email !== "" };
    }
  },
};
