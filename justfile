# Shared recipes for this project.
# Give each recipe a group, and put its summary on the last comment line.
set minimum-version := "1.56.0"
set default-list
set lazy
set export
set ignore-comments

[unix]
set shell := ["bash", "-euo", "pipefail", "-c"]

[windows]
set shell := ["pwsh.exe", "-NoLogo", "-NoProfile", "-Command"]

[group("pm")]
mod pm '.config/just/pm.just'

root := justfile_directory()
system := os() + "/" + arch()
in_ci := env("CI", "false")
KNIP_DISABLE_RAW_TRANSFER := "1"

alias c := check
alias l := lint

# Run standard checks in parallel, with optional full checks.
[arg("mode", pattern="standard|full")]
[group("checks")]
[parallel]
check mode="standard": lint actions links typecheck lint-ts test knip ast-grep check-styles lint-svelte lint-api build-storybook
    {{ if mode == "full" { "just depcruise semgrep audit-deps" } else { "" } }}

# Run text, YAML and recipe linters.
[group("checks")]
[parallel]
lint: typos yamllint just-lsp just-shellcheck nix-lint

[group("checks")]
typos *args:
    {{ require("typos") }} --config .config/text/typos.toml {{ args }}

# Lint every YAML file in strict mode.
[group("checks")]
yamllint *paths=".":
    {{ require("yamllint") }} --strict -c .config/text/yamllint.yaml {{ paths }}

# Analyze recipes for errors with just-lsp.
[group("checks")]
just-lsp:
    {{ require("just-lsp") }} analyze

# Check shell code in recipes with just-shellcheck.
[group("checks")]
just-shellcheck:
    {{ require("just-shellcheck") }}

# Check Nix formatting, style and unused code.
[group("checks")]
[unix]
nix-lint:
    find flake.nix nix -name "*.nix" -exec {{ require("nixfmt") }} --check {} +
    {{ require("statix") }} check .
    {{ require("deadnix") }} --fail flake.nix nix

# Explain where Nix checks run.
[group("checks")]
[windows]
nix-lint:
    @echo "Nix checks run in CI, WSL and Nix shells."

# Check workflows with actionlint, zizmor and pinact.
[group("checks")]
[parallel]
actions: actionlint zizmor pinact

[group("checks")]
actionlint:
    {{ require("actionlint") }}

# Audit workflows for insecure patterns.
[group("checks")]
zizmor:
    {{ require("zizmor") }} .github/workflows

# Verify that every action is pinned to a commit SHA.
[group("checks")]
pinact:
    {{ require("pinact") }} run --check

# Check links, offline by default.
[group("checks")]
links mode="--offline" *args:
    {{ require("lychee") }} {{ mode }} --no-progress --config .config/text/lychee.toml {{ args }} .

# Check licence headers.
[group("checks")]
[script("uv", "run", "--no-project", "--script")]
reuse:
    import shutil
    import subprocess

    reuse = shutil.which("reuse")
    command = [reuse] if reuse else ["uvx", "--from", "reuse[charset-normalizer]==6.2.0", "reuse"]
    raise SystemExit(subprocess.call([*command, "lint"]))

# Collect page icons again after an icon pack changes.
[group("fixes")]
icons:
    node tools/icons/collect.mjs
    just format --write

# Pin every action to a commit SHA. This rewrites workflow files.
[confirm("Rewrite the workflows to pin every action?")]
[group("fixes")]
pin:
    {{ require("pinact") }} run

# Pull template changes into this project. Extra flags go to copier, such as --trust.
[group("fixes")]
update *flags:
    {{ require("copier") }} update --answers-file .config/.copier.yml {{ flags }}

# Delete caches and build folders.
[confirm("Delete .direnv?")]
[group("fixes")]
[script("uv", "run", "--no-project", "--script")]
clean:
    import shutil
    from pathlib import Path

    for path in map(Path, [".direnv"]):
        if path.is_dir() and not path.is_symlink():
            shutil.rmtree(path)
        else:
            path.unlink(missing_ok=True)

# Install Git hooks that run prek.
[group("fixes")]
[script("uv", "run", "--no-project", "--script")]
hooks:
    import subprocess
    from pathlib import Path

    stages = ["pre-commit", "commit-msg", "pre-push"]
    marker = b"written by just hooks"
    hooks = {}
    for stage in stages:
        hook = Path(subprocess.check_output(
            ["git", "rev-parse", "--git-path", f"hooks/{stage}"], encoding="utf-8",
        ).rstrip("\n"))
        if hook.is_symlink() or (hook.exists() and marker not in hook.read_bytes()):
            raise SystemExit(f"{hook} exists and was not written by just hooks.")
        hooks[hook] = stage
    for hook, stage in hooks.items():
        command = "prek run --config .config/prek.yaml --stage pre-commit"
        if stage != "pre-commit":
            command = f'prek hook-impl --config .config/prek.yaml --hook-type {stage} -- "$@"'
        shim = (
            "if command -v mise >/dev/null 2>&1; then\n"
            f"    exec mise exec -- {command}\n"
            "fi\n"
            f"exec {command}\n"
        )
        hook.parent.mkdir(parents=True, exist_ok=True)
        hook.write_bytes(b"#!/bin/sh\n# " + marker + b"\n" + shim.encode())
        hook.chmod(hook.stat().st_mode | 0o111)

# Print platform, project root and tool versions.
[group("info")]
[no-cd]
doctor:
    @echo "system: {{ system }}"
    @echo "root:   {{ root }}"
    @echo "ci:     {{ in_ci }}"
    {{ require("typos") }} --version
    {{ require("yamllint") }} --version
    {{ require("just-lsp") }} --version
    {{ require("just-shellcheck") }} --version
    {{ require("shellcheck") }} --version
    {{ require("actionlint") }} --version
    {{ require("zizmor") }} --version
    {{ require("pinact") }} --version
    {{ require("lychee") }} --version

export JUST_DRIFT_PATH := env("PATH")

# Patch mismatches only warn, because nixpkgs trails each release by days.
# Compare each installed tool with its pin in .config/mise.toml.
[group("info")]
[script("uv", "run", "--no-project", "--python", ">=3.11", "--script")]
drift:
    import os
    import re
    import shutil
    import subprocess
    import tomllib
    from pathlib import Path

    config = Path(".config/mise.toml")
    tools = tomllib.loads(config.read_text(encoding="utf-8"))["tools"]
    path = os.environ["JUST_DRIFT_PATH"]
    environment = {**os.environ, "PATH": path}
    executable_names = {"beads": "bd", "PowerShell": "pwsh"}
    failed = False
    for key, tool in tools.items():
        package = re.split(r"[/:]", key)[-1]
        options = {"version": tool} if isinstance(tool, str) else tool
        pin = options["version"]
        name = options.get("bin", executable_names.get(package, package))
        executable = shutil.which(name, path=path)
        if executable is None:
            print(f"missing: {name} (pin {pin})")
            failed = True
            continue
        result = subprocess.run(
            [executable, "--version"], env=environment,
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace",
        )
        version = re.search(r"\d+\.\d+\.\d+", result.stdout)
        if result.returncode or not version:
            print(f"unknown version: {name} (pin {pin})")
            failed = True
            continue
        installed = version[0]
        if installed.rsplit(".", 1)[0] != pin.rsplit(".", 1)[0]:
            print(f"drift: {name} is {installed}, {config.as_posix()} pins {pin}")
            failed = True
        elif installed != pin:
            print(f"warn: {name} is {installed}, {config.as_posix()} pins {pin}")
    raise SystemExit(failed)

# Check TypeScript types with the strict compiler settings.
[group("checks")]
typecheck: sync-svelte
    {{ if svelte_vite_configs == "falsefalse" { "bunx --no-install tsc --noEmit" } else { "bunx --no-install tsc --noEmit --project tsconfig.svelte.json --runExternalCode" } }}

# Check formatting and run the type-aware TypeScript linter.
[group("checks")]
lint-ts: sync-svelte (format "--check")
    bunx --no-install oxlint --config .config/lint/oxlint.config.ts --type-aware --deny-warnings --ignore-pattern "**/*.svelte" --ignore-pattern "src/app.d.ts" --ignore-pattern ".local/**"

# Format JavaScript, TypeScript, and their tool configuration.
[arg("mode", pattern="--write|--check")]
[group("fixes")]
format mode="--write": (check-styles mode)
    bunx --no-install oxfmt {{ mode }} --ignore-path tools/stylelint/format-ignore src test tools .storybook vite.config.ts cloudflare.config.ts drizzle.config.ts .config/styles/stylelint.config.mjs package.json tsconfig.json tsconfig.svelte.json .config/text/commitlint.config.ts .config/lint/oxlint.config.ts .config/lint/oxlint-plugin.mjs .config/test/playwright.config.ts .config/lint/svelte-eslint.config.mjs .config/lint/.dependency-cruiser.cjs .config/lint/.dependency-cruiser-reporter.mjs .config/lint/knip.json

# Run integration tests, optionally for a single file.
[group("checks")]
test-cli target="./test/integration":
    bun test --timeout 180000 "{{ target }}"

# Run the Bun unit tests.
[group("checks")]
test:
    bun test

# Run the unit tests and enforce line and function coverage thresholds.
[group("checks")]
coverage:
    bun test --coverage

# Run Playwright smoke tests and screenshot comparisons.
[group("checks")]
e2e *args:
    bunx --no-install playwright test --config .config/test/playwright.config.ts {{ args }}

# Regenerate Playwright screenshot baselines.
[group("fixes")]
update-looks: (e2e "test/e2e/looks.spec.ts" "--update-snapshots")

# Build production pages and assets.
[group("checks")]
build:
    bun run build

# Build our component library for local and CI checks.
[group("checks")]
build-storybook $WRAP_WORK_DIR="node_modules/.cache/storybook":
    bun run build-storybook

# Upload files of a built service to a bucket. Run this before each deploy.
[group("release")]
upload-release bucket *where:
    node tools/release/upload.mjs {{ bucket }} {{ where }}

# Validate all HTML pages in build/.
[group("checks")]
audit-html:
    bunx --no-install html-validate --config .config/styles/htmlvalidate.build.config.mjs "build/**/*.html"

# Check compressed sizes of built assets and home HTML.
[group("checks")]
audit-bundle:
    bun run asset-budget

# Check pages, links and accessibility of a fresh build with SquirrelScan.
[group("checks")]
audit-site:
    node tools/audit-site.mjs {{ require("squirrel") }}

# Write our API description again after its schemas change.
[group("fixes")]
describe-api:
    bun tools/api/openapi.ts

# Check our API description with Redocly.
[group("checks")]
lint-api $REDOCLY_TELEMETRY="off":
    bunx --no-install redocly lint docs/api/openapi.json --config .config/api/redocly.yaml

# Find changes that break our API since another revision.
[group("checks")]
compare-api base="origin/main":
    {{ require("oasdiff") }} breaking "{{ base }}:docs/api/openapi.json" docs/api/openapi.json --fail-on ERR

# Send generated requests to a local service with Schemathesis.
[group("checks")]
audit-api:
    node tools/audit-api.mjs {{ require("uvx") }} --from schemathesis==4.36.5 schemathesis

# Scan installed dependencies for known vulnerabilities.
[group("checks")]
audit-deps:
    bun audit

# Measure home page speed on mobile and desktop.
[group("checks")]
audit-perf:
    bun run lighthouse collect --config=.config/test/lighthouserc.json
    bun run lighthouse autorun --config=.config/test/lighthouserc.json --collect.additive '--collect.url=http://localhost/?lhci=desktop' --collect.settings.preset=desktop --failOnUploadFailure

# Find unused files, exports, and dependencies.
[group("checks")]
knip: sync-svelte
    bunx --no-install knip -c .config/lint/knip.json --no-progress

# Check the source and test dependency graph.
[group("checks")]
depcruise: sync-svelte
    bunx --no-install depcruise --config .config/lint/.dependency-cruiser.cjs --output-type 'plugin:file:///{{ replace(root, "\\", "/") }}/.config/lint/.dependency-cruiser-reporter.mjs' src test

# Scan the source tree and test the ast-grep rules.
[group("checks")]
ast-grep:
    bunx --no-install ast-grep scan --config .config/rules/ast-grep/sgconfig.yml src
    bunx --no-install ast-grep test --config .config/rules/ast-grep/sgconfig.yml --skip-snapshot-tests

# Scan source and tests with the Semgrep rules.
[group("checks")]
semgrep:
    {{ require("semgrep") }} scan --config .config/rules/.semgrep.yml --metrics=off --disable-version-check --disable-nosem --strict --error src test

alias lint-styles := check-styles

# Check CSS and HTML rules and formatting.
[group("checks")]
[positional-arguments]
[script("uv", "run", "--no-project", "--script")]
check-styles *paths:
    import shutil
    import subprocess
    import sys
    from pathlib import Path

    def main():
        paths = sys.argv[1:]
        format_only = paths in (["--write"], ["--check"])
        if not Path("package.json").is_file():
            print("Add package.json and install dependencies to run this check.")
            return
        if not format_only:
            require_node()
        files = [f"./{path.as_posix()}" for path in style_files([] if format_only else paths)]
        if files:
            run_checks(files, paths[0] if format_only else None)

    def style_files(paths):
        suffixes = (".css", ".vue", ".html", ".svelte")
        excluded = {".nuxt", ".output", ".nitro", "coverage", "dist", "node_modules", "reports", "vendor", ".svelte-kit"}
        if not paths:
            paths = subprocess.check_output([
                "git", "ls-files", "-z", "--cached", "--others", "--exclude-standard",
                "--", *(f"*{ext}" for ext in suffixes),
            ]).decode("utf-8").split("\0")
        root = Path.cwd().resolve()
        files = set()
        for name in paths:
            path = Path(name).resolve()
            if path.is_relative_to(root) and path.suffix in suffixes and path.is_file():
                rel = path.relative_to(root)
                if excluded.isdisjoint(rel.parts[:-1]):
                    files.add(rel)
        return sorted(files)

    def require_node():
        node = shutil.which("node")
        if node:
            result = subprocess.run([node, "-p", "process.versions.node"], capture_output=True, text=True)
            version = result.stdout.strip().split(".")
            if result.returncode == 0 and len(version) == 3 and all(part.isdecimal() for part in version):
                major, minor, patch = map(int, version)
                if (major == 22 and (minor, patch) >= (22, 2)) or (major == 24 and minor >= 15) or major >= 26:
                    return
        raise SystemExit("Install Node.js 22.22.2+ on Node 22, 24.15.0+ on Node 24, or Node 26+ to run style checks.")

    def run_checks(files, format_mode):
        bun = shutil.which("bun")
        tool = "oxfmt" if format_mode else "stylelint"
        if not bun or not Path(f"node_modules/{tool}/package.json").is_file():
            raise SystemExit("Install Bun and run `bun install` to set up style checks.")

        formatted = [path for path in files if not path.endswith(".svelte")]
        commands = [(["oxfmt", format_mode], formatted)] if format_mode else [
            (["stylelint", "--config", ".config/styles/stylelint.config.mjs"], files),
            (["html-validate", "--config", ".config/styles/htmlvalidate.config.mjs"], [path for path in files if path.endswith(".html") and path not in ("./src/app.html", "./src/studio/app.html", "./src/product/app.html", "./src/service/app.html")]),
            (["oxfmt", "--check"], formatted),
        ]
        for command, inputs in commands:
            for start in range(0, len(inputs), 50):
                result = subprocess.run([bun, "x", "--no-install", *command, "--", *inputs[start:start + 50]])
                if result.returncode:
                    raise SystemExit(result.returncode)

    main()

svelte_vite_configs := path_exists("vite.config.ts") + path_exists("vite.config.js")
svelte_setup := "echo " + quote("Add vite.config.ts with the sveltekit() plugin to run SvelteKit checks.")

# Generate Cloudflare bindings and SvelteKit route types.
[group("checks")]
sync-svelte:
    bunx --no-install cf workers types
    {{ if svelte_vite_configs == "falsefalse" { svelte_setup } else if path_exists("node_modules/@sveltejs/kit/package.json") == "true" { "bunx --no-install svelte-kit sync" } else { error("Install @sveltejs/kit and run bun install to check this app.") } }}

[group("checks")]
lint-svelte: sync-svelte
    {{ if svelte_vite_configs == "falsefalse" { svelte_setup } else { "bunx --no-install svelte-check --tsconfig tsconfig.svelte.json --fail-on-warnings" } }}
    bunx --no-install eslint --config .config/lint/svelte-eslint.config.mjs "**/*.svelte" --max-warnings 0 --no-error-on-unmatched-pattern

[group("info")]
fmt-check:
    just --unstable --fmt --check
