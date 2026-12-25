import { randomBytes, randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { request } from "@playwright/test";
import { run, withPreview } from "./local-service.mjs";

const FOLDER_ORIGIN = "http://127.0.0.1:4177";
const STUDIO_ORIGIN = "http://localhost:4178";
const HOSTED_ORIGIN = "http://127.0.0.1:4178";
const AUDIT_DATABASE_ID = "00000000-0000-4000-8000-000000000002";
const SANDBOX_MODE = ["--mode", "sandbox"];
const VITE_ENTRY = "node_modules/vite/bin/vite.js";
// folder previews skip _headers, which Cloudflare applies.
const RULES = [
  "a11y",
  "core/canonical",
  "core/charset",
  "core/favicon",
  "core/h1",
  "core/og-tags",
  "core/robots-meta",
  "core/title-unique",
  "core/twitter-cards",
  "crawl/noindex-in-sitemap",
  "crawl/robots-txt",
  "crawl/sitemap-4xx",
  "crawl/sitemap-domain",
  "crawl/sitemap-exists",
  "crawl/sitemap-valid",
  "ax/content-signals",
  "ax/ai-crawlers",
  "links/broken-links",
  "schema/json-ld-valid",
  "security/mixed-content",
  "social/og-image-size",
  "social/og-url-match",
];

const audit = (url) =>
  run(
    process.argv[2] ?? "squirrel",
    [
      "audit",
      url,
      "--offline",
      "--passive",
      "--refresh",
      "--no-publish",
      "-y",
      "--rule-include",
      RULES.join(","),
      "--fail-on",
      "errors>0,warnings>0",
    ],
    { NO_TELEMETRY: "1", DO_NOT_TRACK: "1", SQUIRREL_NO_UPDATE: "1" },
  );

const checked = async (res) => {
  if (!res.ok()) {
    const path = new URL(res.url()).pathname;
    throw new Error(`${path} answered ${res.status()}.`);
  }
  return res;
};

async function checkSummary(page, rule) {
  const { origin } = new URL(page);
  const about = `${page.replace(/\/$/, "")}/about.txt`;
  const rules = await fetch(`${origin}/robots.txt`);
  if (!rules.ok || !(await rules.text()).includes(rule)) {
    throw new Error(`${origin}/robots.txt lacks its summary rule.`);
  }
  const map = await fetch(`${origin}/sitemap.xml`);
  if (!map.ok || !(await map.text()).includes(`<loc>${about}</loc>`)) {
    throw new Error(`${origin}/sitemap.xml lacks ${about}.`);
  }
  const res = await fetch(about);
  if (!res.ok || !(await res.text()).endsWith(`\n\n${page}\n`)) {
    throw new Error(`${about} lacks its page address.`);
  }
  return res.headers;
}

async function auditFolder() {
  await checkSummary(`${FOLDER_ORIGIN}/`, "Allow: /about.txt$\n");
  const rules = await readFile("build/_headers", "utf8");
  const rule =
    "/about.txt\n  ! Content-Usage\n  Content-Usage: train-ai=y\n";
  if (
    !rules.includes("/*\n  Content-Usage: train-ai=n\n") ||
    !rules.includes(rule)
  ) {
    throw new Error("Folder build lacks summary header rules.");
  }
  return audit(FOLDER_ORIGIN);
}

async function publishFixture(ctx, id) {
  const media = "build/media";
  const share = (await readdir(media)).find((name) =>
    /^share-[a-f\d]{64}\.jpg$/.test(name),
  );
  if (share === undefined) {
    throw new Error("Folder build produced no share JPEG.");
  }
  const res = await checked(
    await ctx.post("/api/pictures", {
      data: await readFile(`${media}/${share}`),
      headers: { "content-type": "application/octet-stream" },
    }),
  );
  const pic = await res.json();
  const docs = {
    look: {},
    profile: {
      name: `Robin ${id}`,
      handle: "robin",
      bio: "Builds boats and writes about their design.",
      avatar: pic,
      banner: pic,
    },
    work: [
      {
        id: "boat",
        title: "Boat design",
        steps: [{ text: "Draw a plan.", pictures: [] }],
      },
    ],
  };
  await checked(
    await ctx.put("/api/site", {
      data: { docs, revision: 0 },
    }),
  );
  await checked(
    await ctx.post("/api/site/publish", {
      data: { address: `robin-${id}` },
    }),
  );
}

async function auditHosted() {
  const ctx = await request.newContext({
    baseURL: STUDIO_ORIGIN,
    extraHTTPHeaders: { origin: STUDIO_ORIGIN },
  });
  const id = randomUUID().slice(0, 8);
  await using _ctx = {
    [Symbol.asyncDispose]: () => ctx.dispose(),
  };
  await checked(
    await ctx.post("/api/auth/sign-up/email", {
      data: {
        name: "Robin",
        email: `${id}@robin.example`,
        password: randomUUID(),
      },
    }),
  );
  await publishFixture(ctx, id);
  await using _page = {
    async [Symbol.asyncDispose]() {
      await checked(await ctx.delete("/api/site/publish"));
    },
  };
  const page = `${HOSTED_ORIGIN}/robin-${id}`;
  const usage = (
    await checkSummary(page, "Allow: /*/about.txt$\n")
  ).get("content-usage");
  if (usage !== "train-ai=y") {
    throw new Error(`${page}/about.txt lacks its training header.`);
  }
  return await audit(page);
}

const folderBuild = await run(process.execPath, [VITE_ENTRY, "build"], {
  WRAP_SITE_ORIGIN: FOLDER_ORIGIN,
});
if (folderBuild !== 0) {
  process.exit(folderBuild);
}
const folderAudit = await withPreview(FOLDER_ORIGIN, {}, auditFolder);
const env = {
  WRAP_APP: "service",
  WRAP_WORK_DIR: "node_modules/.cache/site-audit",
  WRAP_DATABASE_ID: AUDIT_DATABASE_ID,
  WRAP_APP_ORIGIN: STUDIO_ORIGIN,
  WRAP_PAGES_ORIGIN: HOSTED_ORIGIN,
  BETTER_AUTH_SECRET: randomBytes(32).toString("base64"),
  GITHUB_CLIENT_ID: "none",
  GITHUB_CLIENT_SECRET: "none",
};
const serviceBuild = await run(
  process.execPath,
  [VITE_ENTRY, "build", ...SANDBOX_MODE],
  env,
);
const sandboxSetup =
  serviceBuild ||
  (await run(
    process.execPath,
    [
      "node_modules/cf/bin/cf",
      "d1",
      "migrations",
      "apply",
      AUDIT_DATABASE_ID,
      "--local",
      "--dir",
      "src/service/migrations",
    ],
    env,
  ));
const hostedAudit =
  sandboxSetup ||
  (await withPreview(
    HOSTED_ORIGIN,
    { page: "/robots.txt", args: SANDBOX_MODE, env },
    auditHosted,
  ));
process.exitCode = folderAudit || hostedAudit;
