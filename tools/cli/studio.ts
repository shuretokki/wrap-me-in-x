// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { z } from "zod";
import { readCliBody } from "#boundary/cli.ts";
import { parseJson } from "#boundary/json.ts";

const requestTimeoutMs = 15_000;
const maxAuthReplyKb = 4;
const studioReplySchema = z.unknown();
type RequestOptions = {
  method?: string;
  json?: unknown;
  picture?: Uint8Array<ArrayBuffer>;
  token?: string;
};

/**
 * Check a Studio address before a credential can be sent.
 *
 * @param address - Address supplied by configuration or a person.
 * @returns Canonical origin, or undefined for an unsafe address.
 */
export function serverOrigin(address: string) {
  const url = URL.parse(address);
  if (url === null || url.href !== `${url.origin}/`) {
    return undefined;
  }
  if (url.protocol === "https:") {
    return url.origin;
  }
  if (
    process.env["WRAP_CLI_ALLOW_LOOPBACK_HTTP"] === "on" &&
    /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\/?$/iu.test(address)
  ) {
    return url.origin;
  }
  return undefined;
}

/**
 * Send a request to a validated origin and refuse redirects.
 *
 * @param origin - Canonical Studio origin.
 * @param path - Fixed service endpoint.
 * @param options - Method, optional JSON and terminal credential.
 * @returns A Studio response, including HTTP errors from Studio.
 * @throws An error if an address differs, Studio redirects, or a request fails.
 */
export async function send(
  origin: string,
  path: string,
  options: RequestOptions = {},
) {
  const url = URL.parse(path, origin);
  if (url?.origin !== origin || serverOrigin(origin) !== origin) {
    throw new Error("Use your selected Studio address.");
  }
  const headers = new Headers({ accept: "application/json" });
  if (options.token !== undefined) {
    headers.set("authorization", `Bearer ${options.token}`);
  }
  const body =
    options.picture ??
    (options.json === undefined ? null : JSON.stringify(options.json));
  if (options.picture !== undefined) {
    headers.set("content-type", "application/octet-stream");
  } else if (body !== null || options.method === "DELETE") {
    headers.set("content-type", "application/json");
  }
  return fetch(url, {
    method: options.method ?? "GET",
    headers,
    body,
    redirect: "error",
    signal: AbortSignal.timeout(requestTimeoutMs),
  }).catch(() => {
    throw new Error("Could not reach Studio. Check its address.");
  });
}

/**
 * Read JSON without forwarding server or parser errors to a terminal.
 *
 * @param response - Studio response with an unread body.
 * @param maxKb - Reply limit in kilobytes. Defaults to 4 for sign-in replies.
 * @returns Parsed JSON, or undefined for invalid, unreadable or oversized replies.
 */
export async function jsonFrom(
  response: Response,
  maxKb = maxAuthReplyKb,
) {
  const body = await readCliBody(response.body, maxKb);
  return body
    .andThen((text) => parseJson(text, studioReplySchema))
    .unwrapOr(undefined);
}
