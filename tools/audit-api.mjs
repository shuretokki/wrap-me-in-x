import { randomBytes, randomUUID } from "node:crypto";
import { run, withPreview } from "./local-service.mjs";

const PORT = 4177;
const ORIGIN = `http://localhost:${PORT}`;
const LOCAL_DATABASE = "00000000-0000-4000-8000-000000000001";
const SESSION = "better-auth.session_token=";

const env = {
  WRAP_APP: "service",
  WRAP_WORK_DIR: "node_modules/.cache/service",
  WRAP_APP_ORIGIN: ORIGIN,
  WRAP_PAGES_ORIGIN: `http://127.0.0.1:${PORT}`,
  BETTER_AUTH_SECRET: randomBytes(32).toString("base64"),
  GITHUB_CLIENT_ID: "none",
  GITHUB_CLIENT_SECRET: "none",
};
// only this mode lets a test account sign in with a password.
const mode = ["--mode", "sandbox"];

async function signUp() {
  const res = await fetch(`${ORIGIN}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { origin: ORIGIN, "content-type": "application/json" },
    body: JSON.stringify({
      name: "Robin",
      email: `${randomUUID()}@robin.example`,
      password: randomUUID(),
    }),
  });
  if (!res.ok) {
    throw new Error(`Signing up answered ${res.status}.`);
  }
  const cookie = res.headers
    .getSetCookie()
    .find((text) => text.startsWith(SESSION));
  if (cookie === undefined) {
    throw new Error("Signing up set no session cookie.");
  }
  const { user } = await res.json();
  return {
    API_ACCOUNT: user.id,
    API_SESSION: cookie.slice(SESSION.length).split(";", 1)[0],
  };
}

async function check() {
  const [command = "schemathesis", ...args] = process.argv.slice(2);
  return run(
    command,
    [
      ...args,
      "--config-file",
      ".config/api/schemathesis.toml",
      "run",
      "docs/api/openapi.json",
      "--url",
      ORIGIN,
      "--header",
      `Origin: ${ORIGIN}`,
    ],
    { PYTHONUTF8: "1", ...(await signUp()) },
  );
}

const built = await run(
  process.execPath,
  ["node_modules/vite/bin/vite.js", "build", ...mode],
  env,
);
const ready =
  built ||
  (await run(
    process.execPath,
    [
      "node_modules/cf/bin/cf",
      "d1",
      "migrations",
      "apply",
      LOCAL_DATABASE,
      "--local",
      "--dir",
      "src/service/migrations",
    ],
    env,
  ));
process.exitCode =
  ready ||
  (await withPreview(
    ORIGIN,
    { page: "/studio", args: mode, env },
    check,
  ));
