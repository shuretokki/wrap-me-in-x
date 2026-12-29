import { fail, redirect } from "@sveltejs/kit";
import type { Actions, RequestEvent } from "@sveltejs/kit";
import {
  listCliSessions,
  revokeCliSession,
} from "#service/server/cli-sessions.ts";
import { BROKEN, readCliForm } from "#service/server/failures.ts";

/**
 * Read active terminal sessions for a signed-in account.
 *
 * @param event - Request context with browser identity and response headers.
 * @returns Account details and sessions, or undefined sessions if storage fails.
 * @throws Redirects a signed-out visitor to Studio.
 */
export const load = async (
  event: Pick<RequestEvent, "locals" | "setHeaders">,
) => {
  const { locals, setHeaders } = event;
  setHeaders({ "cache-control": "private, no-store" });
  if (locals.user === undefined) {
    redirect(302, "/studio");
  }
  const { id, name } = locals.user;
  const sessions = await listCliSessions(id).catch(() => undefined);
  return { owner: id, name, sessions };
};

export const actions: Actions = {
  default: async ({ locals, request: req }) => {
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
    const id = form.get("session");
    if (typeof id !== "string" || !/^[a-z\d-]{1,64}$/iu.test(id)) {
      return fail(400, { message: "Choose a command line sign-in." });
    }
    return revokeCliSession(user.id, id).then(
      () => ({ message: "Command line sign-in revoked." }),
      () => fail(503, { message: BROKEN }),
    );
  },
};
