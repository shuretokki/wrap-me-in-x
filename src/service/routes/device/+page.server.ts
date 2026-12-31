import { fail } from "@sveltejs/kit";
import type { Actions, RequestEvent } from "@sveltejs/kit";
import { z } from "zod";
import { userCode } from "#boundary/cli.ts";
import { decideDevice } from "#service/server/cli-sessions.ts";
import { BROKEN, readCliForm } from "#service/server/failures.ts";

const terminalCode = z
  .string()
  .transform((val) => val.replaceAll(/[\s-]/gu, "").toUpperCase())
  .pipe(userCode);
const deviceDecision = z.object({
  code: terminalCode,
  decision: z.enum(["approved", "denied"]),
});

/**
 * Identify which account can approve a terminal sign-in.
 *
 * @param event - Request context with browser identity and response headers.
 * @returns Account ID and name, or undefined fields for a signed-out visitor.
 */
export const load = (
  event: Pick<RequestEvent, "locals" | "setHeaders">,
) => {
  const { locals, setHeaders } = event;
  setHeaders({ "cache-control": "private, no-store" });
  return { owner: locals.user?.id, name: locals.user?.name };
};

export const actions: Actions = {
  review: async ({ locals, request: req }) => {
    if (locals.user === undefined) {
      return fail(401, { message: "Sign in first." });
    }
    const body = await readCliForm(req);
    if (body.form === undefined) {
      return fail(body.status, { message: body.message });
    }
    const code = terminalCode.safeParse(body.form.get("code"));
    if (!code.success) {
      return fail(400, {
        message: "Enter your eight-character terminal code.",
      });
    }
    return { reviewCode: code.data, reviewOwner: locals.user.id };
  },
  decide: async ({ locals, request: req }) => {
    const user = locals.user;
    if (user === undefined) {
      return fail(401, { message: "Sign in first." });
    }
    const body = await readCliForm(req);
    if (body.form === undefined) {
      return fail(body.status, { message: body.message });
    }
    const { form } = body;
    if (form.get("owner") !== user.id) {
      return fail(409, {
        message: "Your account changed. Reload this page.",
      });
    }
    const check = deviceDecision.safeParse({
      code: form.get("code"),
      decision: form.get("decision"),
    });
    if (!check.success) {
      return fail(400, {
        message: "Enter your eight-character terminal code.",
      });
    }
    const { code, decision } = check.data;
    const state = await decideDevice(user.id, code, decision).catch(
      () => "unavailable",
    );
    switch (state) {
      case "limited":
        return fail(429, {
          message: "Too many attempts. Try again in five minutes.",
        });
      case "missing":
        return fail(400, {
          message: "This code is invalid, expired or already used.",
        });
      case "approved":
        return {
          done: true,
          message: "Access approved. Return to your terminal.",
        };
      case "denied":
        return {
          done: true,
          message: "Access denied. You can close this page.",
        };
      default:
        return fail(503, { message: BROKEN });
    }
  },
};
