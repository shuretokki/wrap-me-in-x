// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { setTimeout as wait } from "node:timers/promises";
import { z } from "zod";
import {
  cliAuthPath,
  cliClientId,
  cliDraftPath,
  cliToken,
  deviceGrant,
  userCode,
} from "#boundary/cli.ts";
import { jsonFrom, send } from "./studio.ts";

const millisecondsPerSecond = 1000;
const slowDownSec = 5;
const codeAnswer = z.object({
  user_code: userCode,
  device_code: z.string().regex(/^[a-z\d]{40}$/iu),
  expires_in: z.int().positive().max(1800),
  interval: z.int().positive(),
});
const tokenAnswer = z.object({ access_token: cliToken });
const pollError = z.object({ error: z.string() });

async function poll(origin: string, code: z.infer<typeof codeAnswer>) {
  const end =
    performance.now() + code.expires_in * millisecondsPerSecond;
  let interval = code.interval;
  const json = {
    client_id: cliClientId,
    device_code: code.device_code,
    grant_type: deviceGrant,
  };
  while (performance.now() + interval * millisecondsPerSecond < end) {
    await wait(interval * millisecondsPerSecond);
    const res = await send(origin, `${cliAuthPath}/device/token`, {
      method: "POST",
      json,
    });
    const doc = await jsonFrom(res);
    if (res.ok) {
      const token = tokenAnswer.safeParse(doc);
      if (token.success) {
        return token.data.access_token;
      }
      throw new Error("Studio returned an invalid sign-in response.");
    }
    const err = pollError.safeParse(doc).data?.error;
    if (err === "expired_token") {
      break;
    }
    if (err === "access_denied") {
      throw new Error("Command line sign-in denied.");
    }
    if (err === "slow_down" || res.status === 429) {
      const retry = Number(res.headers.get("retry-after"));
      interval = Math.max(
        interval + slowDownSec,
        Number.isFinite(retry) ? retry : 0,
      );
    } else if (err !== "authorization_pending") {
      throw new Error("Studio could not finish sign-in. Try again.");
    }
  }
  throw new Error("This code expired. Run wrap-me-in-x login again.");
}

/**
 * Reuse a live sign-in or wait for approval of a fresh code.
 *
 * @param origin - Validated Studio origin.
 * @param savedToken - Existing credential for this origin, if any.
 * @returns Token to store privately for this origin.
 * @throws An error if sign-in fails, expires, or is denied.
 */
export async function login(
  origin: string,
  savedToken: string | undefined,
) {
  if (savedToken !== undefined) {
    const res = await send(origin, cliDraftPath, { token: savedToken });
    await res.body?.cancel();
    if (res.ok) {
      return savedToken;
    }
    if (res.status !== 401) {
      throw new Error("Studio could not check your sign-in.");
    }
  }
  const res = await send(origin, `${cliAuthPath}/device/code`, {
    method: "POST",
    json: { client_id: cliClientId },
  });
  if (res.status === 429) {
    throw new Error("Too many attempts. Try again in five minutes.");
  }
  const code = codeAnswer.safeParse(await jsonFrom(res));
  if (!res.ok || !code.success) {
    throw new Error("Studio could not start sign-in.");
  }
  process.stderr.write(
    `Open ${origin}/device and enter ${code.data.user_code}\n`,
  );
  return poll(origin, code.data);
}
