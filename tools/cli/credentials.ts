// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { z } from "zod";
import { cliToken } from "#boundary/cli.ts";
import { parseJson } from "#boundary/json.ts";

const isWindows = process.platform === "win32";
const directoryMode = 0o700;
const fileMode = 0o600;
const otherPermissions = 0o077;
const storedCredential = z.strictObject({
  origin: z.string(),
  token: cliToken,
});
const configFolder = "wrap-me-in-x";
const homeConfigPaths: Partial<Record<NodeJS.Platform, string>> = {
  darwin: "Library/Application Support",
  win32: "AppData/Local",
};

const restrictDirectoryAcl = `
$ErrorActionPreference = 'Stop'
$path = $env:WRAP_CLI_CONFIG_DIRECTORY
$sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
$acl = [System.IO.Directory]::GetAccessControl($path)
$owner = $acl.GetOwner([System.Security.Principal.SecurityIdentifier])
if ($env:WRAP_CLI_CREATED -eq 'yes' -and $owner.IsWellKnown(
  [System.Security.Principal.WellKnownSidType]::BuiltinAdministratorsSid)) {
  $acl.SetOwner($sid)
} elseif ($owner -ne $sid) {
  throw 'Unexpected config owner'
}
$acl.SetAccessRuleProtection($true, $false)
foreach ($rule in $acl.Access) {
  $acl.PurgeAccessRules($rule.IdentityReference)
}
$rule = [System.Security.AccessControl.FileSystemAccessRule]::new(
  $sid, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow')
$acl.AddAccessRule($rule)
[System.IO.Directory]::SetAccessControl($path, $acl)
`;

const ownNewFileScript = `
$ErrorActionPreference = 'Stop'
$path = $env:WRAP_CLI_CONFIG_FILE
$sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
$acl = [System.IO.File]::GetAccessControl($path)
$acl.SetOwner($sid)
[System.IO.File]::SetAccessControl($path, $acl)
`;

const readPrivateFileScript = `
$ErrorActionPreference = 'Stop'
$path = $env:WRAP_CLI_CONFIG_FILE
$sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
$file = [System.IO.File]::Open($path, 'Open', 'Read', 'Read')
try {
  $acl = $file.GetAccessControl()
  $raw = [System.Security.AccessControl.RawSecurityDescriptor]::new(
    $acl.GetSecurityDescriptorBinaryForm(), 0)
  if ($raw.Owner -ne $sid -or $null -eq $raw.DiscretionaryAcl) {
    throw 'Unexpected file permissions'
  }
  foreach ($ace in $raw.DiscretionaryAcl) {
    if ($ace.SecurityIdentifier -ne $sid) {
      throw 'Unexpected file permissions'
    }
  }
  $reader = [System.IO.StreamReader]::new($file)
  [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
  [Console]::Write($reader.ReadToEnd())
} finally {
  $file.Dispose()
}
`;

function windowsPowerShellPath() {
  const root = process.env["SystemRoot"];
  if (root === undefined || !/^[a-z]:[\\/]/iu.test(root)) {
    throw new Error("Windows system directory is unavailable.");
  }
  return join(root, "System32/WindowsPowerShell/v1.0/powershell.exe");
}

function runWindowsStoreScript(
  shell: string,
  dir: string | undefined,
  path?: string,
  created = false,
  ownNewFile = false,
) {
  const src =
    (dir === undefined ? "" : restrictDirectoryAcl) +
    (path === undefined
      ? ""
      : ownNewFile
        ? ownNewFileScript
        : readPrivateFileScript);
  try {
    return execFileSync(
      shell,
      [
        "-NoProfile",
        "-NonInteractive",
        "-EncodedCommand",
        Buffer.from(src, "utf16le").toString("base64"),
      ],
      {
        encoding: "utf8",
        env: {
          ...process.env,
          WRAP_CLI_CREATED: created ? "yes" : "no",
          WRAP_CLI_CONFIG_DIRECTORY: dir,
          WRAP_CLI_CONFIG_FILE: path,
        },
        stdio: ["ignore", "pipe", "ignore"],
        windowsHide: true,
      },
    );
  } catch {
    throw new Error("Credentials need owner-only permissions.");
  }
}

function configRoot() {
  const cfg = isWindows
    ? process.env["LOCALAPPDATA"]
    : process.env["XDG_CONFIG_HOME"];
  if (cfg !== undefined && isAbsolute(cfg)) {
    return join(cfg, configFolder);
  }
  const base = homeConfigPaths[process.platform] ?? ".config";
  return join(homedir(), base, configFolder);
}

function checkOwner(stat: { mode: number; uid: number }) {
  if (
    !isWindows &&
    (stat.uid !== process.getuid?.() ||
      (stat.mode & otherPermissions) !== 0)
  ) {
    throw new Error("Credentials need owner-only permissions.");
  }
}

function prepareDirectory(dir: string) {
  const first = mkdirSync(dir, {
    recursive: true,
    mode: directoryMode,
  });
  const stat = lstatSync(dir);
  if (!stat.isDirectory() || stat.isSymbolicLink()) {
    throw new Error("Command line config must be a private directory.");
  }
  checkOwner(stat);
  return first !== undefined;
}

function read(
  path: string,
  accessWindowsStore: (path?: string) => string,
) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (stat === undefined) {
    accessWindowsStore();
    return undefined;
  }
  if (!stat.isFile() || stat.isSymbolicLink() || stat.nlink !== 1) {
    throw new Error("Command line config must use private files.");
  }
  if (isWindows) {
    return accessWindowsStore(path);
  }
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    checkOwner(fstatSync(fd));
    return readFileSync(fd, "utf8");
  } finally {
    closeSync(fd);
  }
}

function file(dir: string, origin: string) {
  const hash = createHash("sha256").update(origin).digest("hex");
  return join(dir, `${hash}.json`);
}

function write(dir: string, path: string, text: string) {
  const work = mkdtempSync(join(dir, "write-"));
  try {
    const src = join(work, "entry");
    writeFileSync(src, text, { mode: fileMode, flag: "wx" });
    if (isWindows) {
      runWindowsStoreScript(
        windowsPowerShellPath(),
        undefined,
        src,
        false,
        true,
      );
    }
    renameSync(src, path);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/**
 * Open a private store that keeps one credential per Studio origin.
 *
 * On Windows, prepare directory permissions on first use.
 *
 * @returns Operations to select, find, save and remove credentials.
 * @throws An error if this directory is inaccessible or its path is unsafe.
 */
export function openCredentialStore() {
  const dir = configRoot();
  const created = prepareDirectory(dir);
  const shell = isWindows ? windowsPowerShellPath() : undefined;
  const active = join(dir, "server");
  let restricted = false;
  const accessWindowsStore = (path?: string) => {
    if (shell === undefined || (restricted && path === undefined)) {
      return "";
    }
    const text = runWindowsStoreScript(
      shell,
      restricted ? undefined : dir,
      path,
      created,
    );
    restricted = true;
    return text;
  };
  return {
    /**
     * Read a person's last selected Studio origin from disk.
     *
     * @returns A stored origin or undefined if no selection exists.
     * @throws An error if this selection cannot be read securely.
     */
    selected: () => read(active, accessWindowsStore),
    /**
     * Read a credential only if its stored origin matches.
     *
     * @param origin - Studio origin to look up.
     * @returns A token or undefined if no valid credential matches.
     * @throws An error if this credential file cannot be read securely.
     */
    find(origin: string) {
      const text = read(file(dir, origin), accessWindowsStore);
      if (text === undefined) {
        return undefined;
      }
      const doc = parseJson(text, storedCredential);
      return doc.isOk() && doc.value.origin === origin
        ? doc.value.token
        : undefined;
    },
    /**
     * Replace a credential before recording its origin as selected.
     *
     * @param origin - Studio origin that issued this token.
     * @param token - Credential issued by Studio.
     * @throws An error if either file cannot be written.
     */
    save(origin: string, token: string) {
      accessWindowsStore();
      write(dir, file(dir, origin), JSON.stringify({ origin, token }));
      write(dir, active, origin);
    },
    /**
     * Delete a local credential without changing a person's selected origin.
     *
     * @param origin - Studio origin whose credential must be removed.
     * @throws An error if an existing credential cannot be removed.
     */
    remove(origin: string) {
      accessWindowsStore();
      rmSync(file(dir, origin), { force: true });
    },
  };
}
