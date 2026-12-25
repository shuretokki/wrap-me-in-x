import { error } from "@sveltejs/kit";

/**
 * Tell who sent a request.
 *
 * @param locals - What our server knows about a request.
 * @returns Name of an account that never changes.
 * @throws A 401 answer when nobody signed in.
 */
export function personOf(locals: App.Locals) {
  const { user } = locals;
  if (user === undefined) {
    error(401, "Sign in first.");
  }
  return user.id;
}
