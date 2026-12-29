import { expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import {
  chmodSync,
  linkSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cliTokenPrefix } from "#boundary/cli.ts";
import { openCredentialStore } from "#tools/cli/credentials.ts";

const studioOrigin = "https://studio.example";
const otherOrigin = "https://other.example";
const fixtureToken = `${cliTokenPrefix}${"a".repeat(32)}`;
const windowsAclTimeoutMs = 20_000;
const isWindows = process.platform === "win32";
const homeConfigPath =
  process.platform === "win32"
    ? "AppData/Local"
    : process.platform === "darwin"
      ? "Library/Application Support"
      : ".config";

const checkOwnerAndGrantRead = `
$ErrorActionPreference = 'Stop'
$path = $env:WRAP_CLI_TEST_FILE
$sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
$acl = [System.IO.File]::GetAccessControl($path)
foreach ($rule in $acl.Access) {
  if ($rule.IdentityReference.Translate(
    [System.Security.Principal.SecurityIdentifier]) -ne $sid) {
    throw 'Credential permits another user'
  }
}
$sid = [System.Security.Principal.SecurityIdentifier]::new('S-1-5-32-545')
$rule = [System.Security.AccessControl.FileSystemAccessRule]::new(
  $sid, 'Read', 'Allow')
$acl.AddAccessRule($rule)
[System.IO.File]::SetAccessControl($path, $acl)
`;

function checkCredentialStore() {
  const root = mkdtempSync(join(tmpdir(), "wrap-credentials-"));
  const key = isWindows ? "LOCALAPPDATA" : "XDG_CONFIG_HOME";
  const prev = process.env[key];
  process.env[key] = root;
  try {
    const store = openCredentialStore();
    expect(store.find(studioOrigin)).toBeUndefined();
    store.save(studioOrigin, fixtureToken);
    expect(store.selected()).toBe(studioOrigin);
    expect(store.find(otherOrigin)).toBeUndefined();
    expect(store.find(studioOrigin) === fixtureToken).toBe(true);
    const dir = join(root, "wrap-me-in-x");
    const name = readdirSync(dir).find((p) => p.endsWith(".json"));
    if (name === undefined) {
      throw new Error("Missing credential file");
    }
    const path = join(dir, name);
    const alias = join(dir, "alias");
    linkSync(path, alias);
    expect(() => store.find(studioOrigin)).toThrow("private files");
    rmSync(alias);
    if (!isWindows) {
      expect(statSync(dir).mode & 0o777).toBe(0o700);
      expect(statSync(path).mode & 0o777).toBe(0o600);
      chmodSync(path, 0o644);
      expect(() => store.find(studioOrigin)).toThrow("owner-only");
      chmodSync(dir, 0o755);
      expect(() => openCredentialStore()).toThrow("owner-only");
      chmodSync(dir, 0o700);
    }
    store.remove(studioOrigin);
    expect(store.find(studioOrigin)).toBeUndefined();
    const cfg = mkdtempSync(join(root, "config-"));
    symlinkSync(dir, join(cfg, "wrap-me-in-x"), "junction");
    process.env[key] = cfg;
    expect(() => openCredentialStore()).toThrow("private directory");
    const home = isWindows ? "USERPROFILE" : "HOME";
    execFileSync(
      process.execPath,
      [
        "-e",
        `import { homedir } from "node:os";
        import { openCredentialStore } from "./tools/cli/credentials.ts";
        if (homedir() !== process.env.TEST_HOME) throw new Error("Unexpected home");
        openCredentialStore().save("${studioOrigin}", "${fixtureToken}");`,
      ],
      {
        env: {
          ...process.env,
          [home]: root,
          [key]: "relative",
          TEST_HOME: root,
        },
      },
    );
    const file = join(root, homeConfigPath, "wrap-me-in-x", "server");
    expect(statSync(file).isFile()).toBe(true);
  } finally {
    if (prev === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = prev;
    }
    rmSync(root, { recursive: true, force: true });
  }
}

test(
  "stores and removes private credentials by origin",
  checkCredentialStore,
  isWindows ? windowsAclTimeoutMs : undefined,
);

function grantUsersRead(shell: string, path: string) {
  execFileSync(
    shell,
    [
      "-NoProfile",
      "-NonInteractive",
      "-EncodedCommand",
      Buffer.from(checkOwnerAndGrantRead, "utf16le").toString("base64"),
    ],
    {
      env: { ...process.env, WRAP_CLI_TEST_FILE: path },
      stdio: "ignore",
    },
  );
}

function checkWindowsStore() {
  const root = mkdtempSync(join(tmpdir(), "wrap-credentials-"));
  const cfg = process.env["LOCALAPPDATA"];
  const systemRoot = process.env["SystemRoot"];
  process.env["LOCALAPPDATA"] = root;
  try {
    openCredentialStore().save(studioOrigin, fixtureToken);
    const store = openCredentialStore();
    process.env["SystemRoot"] = "relative";
    expect(() => openCredentialStore()).toThrow("system directory");
    process.env["SystemRoot"] = systemRoot;
    expect(store.selected()).toBe(studioOrigin);
    grantUsersRead(
      join(
        systemRoot ?? "",
        "System32/WindowsPowerShell/v1.0/powershell.exe",
      ),
      join(root, "wrap-me-in-x", "server"),
    );
    expect(() => openCredentialStore().selected()).toThrow(
      "owner-only",
    );
  } finally {
    process.env["LOCALAPPDATA"] = cfg;
    process.env["SystemRoot"] = systemRoot;
    rmSync(root, { recursive: true, force: true });
  }
}

test.skipIf(!isWindows)(
  "checks ACLs on the first Windows store read",
  checkWindowsStore,
  windowsAclTimeoutMs,
);
