import { okAsync } from "neverthrow";
import {
  readAccountDraft,
  writeAccountDraft,
} from "#boundary/drafts.ts";
import { cleanGithub } from "./account-docs";

/**
 * Read a guest's draft without its GitHub settings.
 *
 * If a stored draft still has these settings, this replaces it.
 *
 * @returns Guest draft, undefined when none exists, or a storage error.
 */
export const readGuestDraft = () =>
  readAccountDraft(undefined).andThen((guest) => {
    if (guest === undefined) {
      return okAsync(undefined);
    }
    const docs = cleanGithub(guest.docs, { state: "none" });
    if (docs === guest.docs) {
      return okAsync(guest);
    }
    const clean = { ...guest, docs };
    return writeAccountDraft(undefined, clean)
      .map(() => clean)
      .orElse(() => okAsync(clean));
  });
