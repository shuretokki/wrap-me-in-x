import { afterEach, beforeEach, expect, test } from "bun:test";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import {
  copyPictures,
  hasPictureFile,
  listDirectory,
  listJson,
  readPicture,
  readText,
} from "../../src/boundary/site-files";
import {
  installBuild,
  makeWorkspace,
  pointAdmin,
  removeBuildAdmin,
  removeWorkspace,
  writeStarter,
} from "../../src/boundary/site-output";

let dir = "";

function put(path: string, text = "x") {
  const file = join(dir, path);
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, text);
}

beforeEach(() => {
  dir = makeWorkspace();
});

afterEach(() => {
  removeWorkspace(dir, true);
});

test("moves a finished build to a new folder", () => {
  put("stage/build/index.html", "new");
  const out = join(dir, "out");
  expect(installBuild(join(dir, "stage"), out).isOk()).toBe(true);
  expect(readFileSync(join(out, "index.html"), "utf8")).toBe("new");
});

test("waits while another program holds a new folder", async () => {
  put("stage/build/index.html", "new");
  const code = `console.log("ready"); setTimeout(() => {}, 200)`;
  // Windows refuses to move a folder that a program runs in.
  await using busy = Bun.spawn([process.execPath, "-e", code], {
    cwd: join(dir, "stage/build"),
    stdout: "pipe",
  });
  await busy.stdout.getReader().read();
  const out = join(dir, "out");
  expect(installBuild(join(dir, "stage"), out).isOk()).toBe(true);
  expect(readdirSync(out)).toEqual(["index.html"]);
});

test("replaces an earlier build", () => {
  put("stage/build/index.html", "new");
  put("out/_app/version.json", "{}");
  put("out/old.html", "old");
  const out = join(dir, "out");
  expect(installBuild(join(dir, "stage"), out).isOk()).toBe(true);
  expect(readdirSync(out)).toEqual(["index.html"]);
});

test("leaves a folder with other files alone", () => {
  put("stage/build/index.html", "new");
  put("out/thesis.docx", "years of work");
  const out = join(dir, "out");
  expect(installBuild(join(dir, "stage"), out).isErr()).toBe(true);
  expect(readdirSync(out)).toEqual(["thesis.docx"]);
});

test("brings an earlier build back when a new one is missing", () => {
  put("stage/notes.txt");
  put("out/_app/version.json", "{}");
  const out = join(dir, "out");
  expect(installBuild(join(dir, "stage"), out).isErr()).toBe(true);
  expect(existsSync(join(out, "_app/version.json"))).toBe(true);
});

test("keeps a workspace that still holds an earlier build", () => {
  put("stage/previous/index.html", "old");
  removeWorkspace(join(dir, "stage"));
  expect(existsSync(join(dir, "stage/previous"))).toBe(true);
  removeWorkspace(join(dir, "stage"), true);
  expect(existsSync(join(dir, "stage"))).toBe(false);
});

test("never writes a starter over existing files", () => {
  put("site/diary.txt", "mine");
  const site = join(dir, "site");
  const res = writeStarter(site, {}, new Map());
  expect(res.isErr()).toBe(true);
  expect(readdirSync(dir)).toEqual(["site"]);
  expect(readdirSync(site)).toEqual(["diary.txt"]);
});

test("copies pictures and leaves other files behind", () => {
  put("media/a.webp");
  put("media/secrets.env");
  put("site/media/sample.webp");
  const to = join(dir, "site/media");
  expect(copyPictures(join(dir, "media"), to).isOk()).toBe(true);
  expect(readdirSync(to)).toEqual(["a.webp"]);
});

test("reads only pictures that exist", () => {
  put("media/a.webp", "ink");
  const media = join(dir, "media");
  expect(readPicture(media, "a.webp")?.toString()).toBe("ink");
  expect(readPicture(media, "b.webp")).toBeUndefined();
});

test("lists content files in a fixed order", () => {
  put("content/projects/b.json");
  put("content/look.json");
  put("content/notes.md");
  expect(listJson(join(dir, "content")).unwrapOr([])).toEqual([
    "content/look.json",
    "content/projects/b.json",
  ]);
  expect(listJson(join(dir, "none")).isErr()).toBe(true);
});

test("tells a missing file from one it cannot read", () => {
  put("content/look.json", "{}");
  const gone = readText(join(dir, "nowhere.json"));
  expect(gone.isErr() && gone.error).toBeUndefined();
  const folder = readText(join(dir, "content"));
  expect(folder.isErr() && folder.error).toBeString();
  const missing = listDirectory(join(dir, "nowhere"));
  expect(missing.isErr() && missing.error).toBeUndefined();
  expect(listDirectory(join(dir, "content")).isOk()).toBe(true);
});

test("does not take a folder for a picture", () => {
  mkdirSync(join(dir, "media/a.webp"), { recursive: true });
  const found = hasPictureFile(join(dir, "media"), "a.webp");
  expect(found.unwrapOr(true)).toBe(false);
});

test("writes a starter into a new folder", () => {
  const site = join(dir, "site");
  const res = writeStarter(
    site,
    { "content/look.json": {} },
    new Map(),
  );
  expect(res.isOk()).toBe(true);
  expect(readFileSync(join(site, "content/look.json"), "utf8")).toBe(
    "{}\n",
  );
});

test("copies sample pictures into a new site", () => {
  put("app/a.webp", "ink");
  const site = join(dir, "site");
  const pictures = new Map([
    ["static/media/a.webp", join(dir, "app/a.webp")],
  ]);
  expect(writeStarter(site, {}, pictures).isOk()).toBe(true);
  expect(readFileSync(join(site, "static/media/a.webp"), "utf8")).toBe(
    "ink",
  );
});

test("refuses to build over a single file", () => {
  put("stage/build/index.html", "new");
  put("out", "a file");
  const out = join(dir, "out");
  expect(installBuild(join(dir, "stage"), out).isErr()).toBe(true);
  expect(readFileSync(out, "utf8")).toBe("a file");
});

test("points an editor at a site's repository or removes it", () => {
  put("admin/config.yml", "backend:\n  name: github\n  repo: a/b\n");
  expect(pointAdmin(dir, "robin/home").isOk()).toBe(true);
  expect(readFileSync(join(dir, "admin/config.yml"), "utf8")).toBe(
    "backend:\n  name: github\n  repo: robin/home\n",
  );
  expect(removeBuildAdmin(dir).isOk()).toBe(true);
  expect(existsSync(join(dir, "admin"))).toBe(false);
  expect(pointAdmin(dir, "robin/home").isErr()).toBe(true);
});
