import { drizzle } from "drizzle-orm/d1";
import { Effect } from "effect";
import { clean } from "#service/server/clean.ts";

type CleanerEnv = Pick<Cloudflare.Env, "DB" | "FILES">;

export default {
  /**
   * Run a cleanup and report counts for each step.
   *
   * @param _event - Trigger that started this run.
   * @param env - Shared storage bindings.
   * @returns Completion, or rejection when a step fails.
   */
  scheduled(_event, env) {
    return Effect.runPromise(
      clean(drizzle(env.DB), env.FILES).pipe(
        Effect.tap((stats) => Effect.logInfo("Account cleanup", stats)),
        Effect.tapError((err) =>
          Effect.logError("Account cleanup failed", err.counts),
        ),
        Effect.asVoid,
      ),
    );
  },
} satisfies ExportedHandler<CleanerEnv>;
