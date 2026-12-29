// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { ResultAsync } from "neverthrow";
import { saveAnswer } from "#boundary/api-contract.ts";
import {
  checkProfileField,
  cliDraft,
  cliDraftPath,
  cliSessionPath,
  profileField,
} from "#boundary/cli.ts";
import { maxDraftKb } from "#service/site-draft.ts";
import type { HostedRequest } from "./args.ts";
import { openCredentialStore } from "./credentials.ts";
import { login } from "./login.ts";
import { jsonFrom, send, serverOrigin } from "./studio.ts";

const defaultOrigin = "http://localhost:5173";
const maxDraftReplyKb = maxDraftKb + 1;
const sessionEndedMessage = "Sign-in ended. Run wrap-me-in-x login.";

async function readDraft(origin: string, token: string) {
  const res = await send(origin, cliDraftPath, { token });
  if (res.status === 401) {
    throw new Error(sessionEndedMessage);
  }
  const doc = cliDraft.safeParse(await jsonFrom(res, maxDraftReplyKb));
  if (!res.ok || !doc.success) {
    throw new Error("Could not read your Studio draft.");
  }
  return doc.data;
}

async function setField(
  req: Extract<HostedRequest, { command: "set" }>,
  origin: string,
  token: string,
) {
  const field = profileField.safeParse(req.field);
  if (!field.success) {
    return { code: 2, message: "Use name, handle, bio or location." };
  }
  if (!checkProfileField(field.data, req.value).success) {
    return { code: 3, message: `Invalid profile ${field.data}.` };
  }
  const { docs, revision } = await readDraft(origin, token);
  if (docs === null) {
    throw new Error("Save a draft in Studio first.");
  }
  const res = await send(origin, cliDraftPath, {
    method: "PUT",
    token,
    json: { field: field.data, value: req.value, revision },
  });
  if (res.status === 409) {
    throw new Error(
      "Studio saved a newer draft. Run show and try again.",
    );
  }
  if (res.status === 401) {
    throw new Error(sessionEndedMessage);
  }
  const saved = saveAnswer.safeParse(await jsonFrom(res));
  if (!res.ok || !saved.success) {
    throw new Error("Could not save your Studio draft.");
  }
  return {
    code: 0,
    revision: saved.data.revision,
    message: `Saved ${field.data}.`,
  };
}

async function hosted(req: HostedRequest) {
  const store = openCredentialStore();
  const origin = serverOrigin(
    req.options.server ??
      store.selected() ??
      process.env["WRAP_APP_ORIGIN"] ??
      defaultOrigin,
  );
  if (origin === undefined) {
    return {
      code: 2,
      message: "Use an HTTPS Studio address without a path.",
    };
  }
  const token = store.find(origin);
  switch (req.command) {
    case "login": {
      const access = await login(origin, token);
      try {
        store.save(origin, access);
      } catch {
        if (access !== token) {
          await send(origin, cliSessionPath, {
            method: "DELETE",
            token: access,
          }).catch(() => undefined);
        }
        throw new Error("Could not save sign-in. Open Studio Account.");
      }
      return { code: 0, message: `Signed in to ${origin}.` };
    }
    case "show": {
      if (token === undefined) {
        throw new Error("Run wrap-me-in-x login first.");
      }
      const doc = await readDraft(origin, token);
      return doc.docs === null
        ? { code: 0, ...doc, message: "You have no saved draft yet." }
        : { code: 0, ...doc };
    }
    case "set": {
      if (token === undefined) {
        throw new Error("Run wrap-me-in-x login first.");
      }
      return setField(req, origin, token);
    }
    case "logout": {
      if (token === undefined) {
        return { code: 0, message: "Already signed out." };
      }
      const res = await send(origin, cliSessionPath, {
        method: "DELETE",
        token,
      });
      if (res.status !== 204 && res.status !== 401) {
        throw new Error("Could not end your sign-in. Try again.");
      }
      store.remove(origin);
      return { code: 0, message: "Signed out." };
    }
  }
}

/**
 * Run a hosted command from any working directory.
 *
 * @param request - Selected command and its arguments.
 * @returns An exit code and draft output or a message for this terminal.
 */
export async function runHosted(request: HostedRequest) {
  const res = await ResultAsync.fromPromise(
    hosted(request),
    (err: unknown) => (err instanceof Error ? err.message : "Failed."),
  );
  return res.isOk() ? res.value : { code: 1, message: res.error };
}
