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
}

export interface CliRequest {
  command: Action;
  dir: string;
  options: Options;
}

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
    message: "Choose new, validate, dev, studio, build or publish",
  };
}
