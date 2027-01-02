import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const output = ".cloudflare/output/v1/workers/default";
const worker = JSON.parse(
  await readFile(join(output, "worker.config.json"), "utf8"),
);
const { DB, FILES, CLI_BEARER_LIMIT, ASSETS, ...bindings } = worker.env;
const vars = {};
const required = [];
for (const [name, binding] of Object.entries(bindings)) {
  if (binding.type === "secret") {
    required.push(name);
  } else {
    assert.equal(binding.type, "text");
    vars[name] = binding.value;
  }
}

assert.equal(ASSETS.type, "assets");
assert.equal(vars.TEST_VERSION, "on");
assert.equal(vars.INDEX_PAGES, "");
assert.ok(!("LOCAL_SIGN_IN" in bindings));
assert.match(vars.OWNER_GITHUB_ID, /^\d+$/u);
assert.ok(DB.id && DB.name && FILES.name === DB.name);
assert.notEqual(DB.id, "00000000-0000-4000-8000-000000000001");
assert.notEqual(vars.APP_ORIGIN, vars.PAGES_ORIGIN);
for (const origin of [vars.APP_ORIGIN, vars.PAGES_ORIGIN]) {
  const url = new URL(origin);
  assert.equal(url.protocol, "https:");
  assert.equal(url.origin, origin);
}

// keep secret values on Cloudflare and bind only our app domain.
const config = {
  name: worker.name,
  main: `bundle/${worker.manifest.mainModule}`,
  compatibility_date: worker.compatibilityDate,
  compatibility_flags: worker.compatibilityFlags,
  workers_dev: false,
  preview_urls: false,
  observability: {
    enabled: true,
    logs: { invocation_logs: false, enabled: true },
  },
  no_bundle: true,
  find_additional_modules: true,
  base_dir: "bundle",
  rules: [{ type: "ESModule", globs: ["**/*.js", "**/*.mjs"] }],
  vars,
  d1_databases: [
    { binding: "DB", database_name: DB.name, database_id: DB.id },
  ],
  r2_buckets: [{ binding: "FILES", bucket_name: FILES.name }],
  services: [],
  assets: { directory: "assets", binding: "ASSETS" },
  secrets: { required },
  routes: [
    { custom_domain: true, pattern: new URL(vars.APP_ORIGIN).hostname },
  ],
  ratelimits: [
    {
      name: "CLI_BEARER_LIMIT",
      namespace_id: CLI_BEARER_LIMIT.namespace,
      simple: CLI_BEARER_LIMIT.simple,
    },
  ],
};
await writeFile(join(output, "service.json"), JSON.stringify(config));
