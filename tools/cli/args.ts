// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import { Command, InvalidArgumentError, Option } from "commander";

export interface ProfileOptions {
  name?: string;
  handle?: string;
  bio?: string;
  location?: string;
  url?: string;
}

type Action =
  | "new"
  | "validate"
  | "dev"
  | "studio"
  | "build"
  | "publish";
interface Options extends ProfileOptions {
  out?: string;
  origin?: string;
  preview?: string;
  dryRun?: boolean;
  yes?: boolean;
  server?: string;
}

interface SiteRequest {
  command: Action;
  dir: string;
  options: Options;
}

export type HostedRequest =
  | { command: "login"; options: Options }
  | { command: "show" | "logout"; options: Options }
  | { command: "apply" | "upload"; options: Options; file: string }
  | {
      command: "release";
      options: Options;
      address: string;
      revision: string;
    }
  | { command: "set"; options: Options; field: string; value: string };

export type CliRequest = SiteRequest | HostedRequest;

function readOrigin(val: string) {
  const url = URL.parse(val);
  if (url?.protocol !== "https:" || url.href !== `${url.origin}/`) {
    throw new InvalidArgumentError(
      "Use an HTTPS address without a path.",
    );
  }
  return url.origin;
}

function readPreviewName(val: string) {
  if (!/^[a-z][a-z\d-]*$/.test(val)) {
    throw new InvalidArgumentError(
      "Use lower case letters and digits.",
    );
  }
  return val;
}

/**
 * Read command arguments without writing output or exiting.
 *
 * @param args - Arguments after this program's name.
 * @returns A command, help text, or an argument error with its output mode.
 */
export function parseArgs(args: Array<string>) {
  const end = args.indexOf("--");
  const json = args
    .slice(0, end < 0 ? args.length : end)
    .includes("--json");
  const state = { help: "" };
  let request: CliRequest | undefined;
  const cli = new Command("wrap-me-in-x")
    .option("--json", "Write a JSON result")
    .configureOutput({
      writeOut: (msg) => {
        state.help += msg;
      },
      writeErr: () => {},
    });
  let help = false;
  cli.exitOverride((err) => {
    help = err.exitCode === 0;
    throw err;
  });
  const add = (cmd: Action, desc: string) =>
    cli
      .command(cmd)
      .description(desc)
      .argument("<dir>")
      .action((dir: string, opts: Options) => {
        request = { command: cmd, dir, options: opts };
      });

  add("new", "Create a site folder")
    .option("--name <name>", "Profile name")
    .option("--handle <handle>", "Profile handle")
    .option("--bio <bio>", "Profile bio")
    .option("--location <location>", "Profile location")
    .option("--url <url>", "Profile HTTPS URL")
    .option("--yes", "Use defaults for optional fields");
  add("validate", "Check site files");
  add("dev", "Preview a site");
  add("studio", "Try our editor with a site's content");
  add("build", "Build a static site")
    .option("--out <dir>", "Choose an output folder")
    .addOption(
      new Option(
        "--origin <url>",
        "Live HTTPS address, for a sitemap and share previews",
      ).argParser(readOrigin),
    );
  add("publish", "Build a site and upload it to Cloudflare")
    .addOption(
      new Option("--origin <url>", "Live HTTPS address")
        .argParser(readOrigin)
        .conflicts("preview"),
    )
    .addOption(
      new Option(
        "--preview <name>",
        "Upload to a separate link with this name",
      )
        .argParser(readPreviewName)
        .conflicts("dryRun"),
    )
    .option("--dry-run", "List files without uploading");

  cli
    .command("login")
    .description("Sign in to Studio from a terminal")
    .option("--server <url>", "Studio address")
    .action((options: Options) => {
      request = { command: "login", options };
    });
  cli
    .command("show")
    .description("Read your saved Studio draft")
    .action(() => {
      request = { command: "show", options: {} };
    });
  cli
    .command("set")
    .description("Change name, handle, bio, location, since or cv")
    .argument("<field>")
    .argument("<value>")
    .action((field: string, value: string) => {
      request = { command: "set", options: {}, field, value };
    });
  for (const command of ["apply", "upload"] as const) {
    cli
      .command(command)
      .description(
        command === "apply"
          ? "Save edits to a show --json file"
          : "Upload a private picture and print its reference",
      )
      .argument("<file>")
      .action((file: string) => {
        request = { command, options: {}, file };
      });
  }
  cli
    .command("release")
    .description("Publish a reviewed Studio revision at this address")
    .argument("<address>")
    .argument("<revision>")
    .action((address: string, revision: string) => {
      request = { command: "release", options: {}, address, revision };
    });
  cli
    .command("logout")
    .description("End this terminal sign-in")
    .action(() => {
      request = { command: "logout", options: {} };
    });

  if (args.length === 0) {
    return { json, help: cli.helpInformation(), code: 2 };
  }
  try {
    cli.parse(args, { from: "user" });
    if (request?.command === "publish") {
      const { origin, preview } = request.options;
      if (origin === undefined && preview === undefined) {
        return { json, message: "Set --origin or --preview" };
      }
    }
    if (request !== undefined) {
      return { json, request };
    }
  } catch (error) {
    if (help) {
      return { json, help: state.help, code: 0 };
    }
    const msg = String(error).replace(/^.*error: /i, "");
    return { json, message: msg };
  }
  return {
    json,
    message: "Choose a command listed in --help",
  };
}
