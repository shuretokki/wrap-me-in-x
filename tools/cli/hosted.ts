// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { open } from "node:fs/promises";
import { ResultAsync } from "neverthrow";
import {
  saveAnswer,
  pictureAnswer,
  publishAnswer,
} from "#boundary/api-contract.ts";
import {
  checkProfileField,
  cliDraft,
  cliDraftPath,
  cliRelease,
  cliReleasePath,
  cliPicturePath,
  cliSessionPath,
  profileField,
} from "#boundary/cli.ts";
import { parseJson } from "#boundary/json.ts";
import { checkUpload, MAX_IMAGE_BYTES } from "#boundary/upload.ts";
import { maxDraftKb, checkSite } from "#service/site-draft.ts";
import type { HostedRequest } from "./args.ts";
import { openCredentialStore } from "./credentials.ts";
import { login } from "./login.ts";
import { jsonFrom, send, serverOrigin } from "./studio.ts";

const defaultOrigin = "http://localhost:5173";
const maxDraftReplyKb = maxDraftKb + 1;
const bytesPerKb = 1000;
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
    return {
      code: 2,
      message: `Use ${profileField.options.join(", ")}.`,
    };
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
  return savedDraft(res, field.data);
}

async function savedDraft(res: Response, label: string) {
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
    message: `Saved ${label}. Revision ${saved.data.revision}.`,
  };
}

async function readFile(file: string, limit: number) {
  const handle = await open(file, "r");
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > limit) {
      throw new Error(
        "Choose a regular file within your upload limit.",
      );
    }
    const buf = new Uint8Array(stat.size + 1);
    const { bytesRead } = await handle.read(buf);
    if (bytesRead !== stat.size) {
      throw new Error("File changed. Try again.");
    }
    return buf.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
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
    case "apply": {
      if (token === undefined) {
        throw new Error(sessionEndedMessage);
      }
      const bytes = await readFile(
        req.file,
        maxDraftReplyKb * bytesPerKb,
      );
      const doc = parseJson(new TextDecoder().decode(bytes), cliDraft);
      if (
        doc.isErr() ||
        doc.value.revision === 0 ||
        doc.value.docs === null
      ) {
        return {
          code: 3,
          message: "Edit a saved draft from show --json.",
        };
      }
      const valid = checkSite(doc.value.docs);
      if (valid.isErr()) {
        return { code: 3, message: valid.error.join(", ") };
      }
      const res = await send(origin, cliDraftPath, {
        method: "PATCH",
        token,
        json: doc.value,
      });
      return savedDraft(res, "draft");
    }
    case "upload": {
      if (token === undefined) {
        throw new Error(sessionEndedMessage);
      }
      const picture = await readFile(req.file, MAX_IMAGE_BYTES);
      const check = checkUpload(picture);
      if (check.isErr()) {
        return { code: 3, message: check.error };
      }
      const res = await send(origin, cliPicturePath, {
        method: "POST",
        token,
        picture,
      });
      if (res.status === 401) {
        throw new Error(sessionEndedMessage);
      }
      const image = pictureAnswer.safeParse(await jsonFrom(res));
      if (!res.ok || !image.success) {
        throw new Error("Could not upload your picture.");
      }
      return {
        code: 0,
        picture: image.data,
        message: JSON.stringify(image.data),
      };
    }
    case "release": {
      if (token === undefined) {
        throw new Error(sessionEndedMessage);
      }
      const revision = Number(req.revision);
      const data = cliRelease.safeParse({
        address: req.address,
        revision,
      });
      if (!data.success || String(revision) !== req.revision) {
        return {
          code: 2,
          message: "Use an address and a positive revision number.",
        };
      }
      const res = await send(origin, cliReleasePath, {
        method: "POST",
        token,
        json: data.data,
      });
      if (res.status === 409) {
        throw new Error(
          "Check your address and revision with Studio before retrying.",
        );
      }
      if (res.status === 401) {
        throw new Error(sessionEndedMessage);
      }
      const live = publishAnswer.safeParse(await jsonFrom(res));
      if (!res.ok || !live.success) {
        throw new Error(
          "Could not publish. Check your draft and address in Studio.",
        );
      }
      return { code: 0, url: live.data.url };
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
