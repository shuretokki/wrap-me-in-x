import { run, withPreview } from "./local-service.mjs";

const ORIGIN = "http://127.0.0.1:4177";
// a local server sends none of our headers. test/unit/headers.test.ts
// covers those.
const RULES = [
  "a11y",
  "core/canonical",
  "core/charset",
  "core/favicon",
  "core/h1",
  "core/og-tags",
  "core/robots-meta",
  "core/twitter-cards",
  "crawl/robots-txt",
  "crawl/sitemap-exists",
  "crawl/sitemap-valid",
  "links/broken-links",
  "security/mixed-content",
];

const built = await run(
  process.execPath,
  ["node_modules/vite/bin/vite.js", "build"],
  { WRAP_SITE_ORIGIN: ORIGIN },
);
if (built !== 0) {
  process.exit(built);
}
process.exitCode = await withPreview(ORIGIN, {}, () =>
  run(
    process.argv[2] ?? "squirrel",
    [
      "audit",
      ORIGIN,
      "--offline",
      "--no-publish",
      "-y",
      "--rule-include",
      RULES.join(","),
      "--fail-on",
      "errors>0,warnings>0",
    ],
    { NO_TELEMETRY: "1", DO_NOT_TRACK: "1", SQUIRREL_NO_UPDATE: "1" },
  ),
);
