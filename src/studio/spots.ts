import { postName } from "#lib/content/post-name.ts";
import { contactSchema } from "#lib/content/schema.ts";
import type { SiteDocuments } from "#lib/content/site.ts";
import type { SettingsLevel } from "./groups";

/** Where somebody fixes one problem. */
export interface Spot extends SettingsLevel {
  /** Name of a field, as its data-field attribute holds it. */
  field: string;
  /** Zero-based position of a step within its thread. */
  step?: number;
  label: string;
}

const profile = (
  group: Spot["group"],
  field: string,
  label: string,
): Spot => ({ tab: "Profile", group, field, label });

const fixed = new Map([
  ["name", profile("bio", "name", "Name")],
  ["handle", profile("bio", "handle", "Handle")],
  ["bio", profile("bio", "bio", "Bio")],
  ["location", profile("facts", "location", "Location")],
  ["since", profile("facts", "since", "Since")],
  ["showPosts", profile("facts", "showPosts", "Number of posts")],
  ["cv", profile("facts", "cv", "CV")],
  [
    "githubTab.shown",
    {
      tab: "Site",
      group: "github",
      field: "github-shown",
      label: "Show a GitHub tab",
    } satisfies Spot,
  ],
  [
    "githubTab.projects",
    {
      tab: "Site",
      group: "github",
      field: "github-projects",
      label: "GitHub projects",
    } satisfies Spot,
  ],
  ["action.url", profile("action", "action-url", "Button link")],
  ["action.text", profile("action", "action-text", "Button text")],
  ["footer.title", profile("footer", "footer-title", "Footer title")],
  ["footer.text", profile("footer", "footer-text", "Footer text")],
  [
    "workLabel",
    {
      tab: "Work",
      field: "work-label",
      label: "Section name",
    } satisfies Spot,
  ],
]);

function inProfile(path: string, docs: SiteDocuments): Spot {
  if (path.startsWith("contact")) {
    const all = [docs.profile.contact ?? []].flat();
    const at = all.findIndex(
      (el) => !contactSchema.safeParse(el).success,
    );
    return profile("action", `contact-${Math.max(0, at)}`, "Contact");
  }
  const [, link] = /^links\.(\d+)/.exec(path) ?? [];
  if (link !== undefined) {
    const label = `Link ${Number(link) + 1}`;
    return profile("action", `social-${link}`, label);
  }
  const [, role] = /^experience\.(\d+)/.exec(path) ?? [];
  if (role !== undefined) {
    const label = `Role ${Number(role) + 1}`;
    return profile("experience", `role-${role}`, label);
  }
  return fixed.get(path) ?? profile("bio", "name", "Profile");
}

type WorkSpot = Pick<Spot, "group" | "field" | "label">;

const postField = (field: string, label: string): WorkSpot => ({
  field,
  label,
});

/**
 * Name a step by its title or position.
 *
 * @param title - Optional title from a draft.
 * @param index - Zero-based position within a thread.
 * @returns Trimmed title, or a numbered label for a blank title.
 */
export function stepLabel(title: string | undefined, index: number) {
  const name = title?.trim() ?? "";
  return name === "" ? `Step ${index + 1}` : name;
}

function inThread(
  entry: SiteDocuments["work"][number] | undefined,
  row: string | undefined,
  field: string | undefined,
): Spot {
  const spot: Spot = {
    tab: "Work",
    postId: entry?.id,
    group: "thread",
    field: "steps",
    label: `${postName(entry)}: Thread`,
  };
  if (row !== undefined) {
    const idx = Number(row);
    const name = stepLabel(entry?.steps?.[idx]?.title, idx);
    spot.step = idx;
    spot.field = field === "pictures" ? "step-pictures" : "step-text";
    spot.label = `${postName(entry)}: ${name}`;
  }
  return spot;
}

function inWork(path: string, docs: SiteDocuments): Spot {
  const [idx = "0", part = "title", pos, name] = path.split(".");
  const post = docs.work[Number(idx)];
  if (part === "steps") {
    return inThread(post, pos, name);
  }
  const place = postName(post);
  const row = pos ?? "0";
  const nth = Number(row) + 1;
  const spots = new Map<string, WorkSpot>([
    [
      "links",
      {
        group: "links",
        field: name === "label" ? `link-label-${row}` : `link-${row}`,
        label: `Link ${nth}`,
      },
    ],
    [
      "credits",
      {
        group: "details",
        field:
          name === "value" ? `credit-value-${row}` : `credit-${row}`,
        label: `Credit ${nth}`,
      },
    ],
    ["date", postField("date", "When")],
    ["text", postField("text", "About it")],
    [
      "compare",
      {
        group: "media",
        field: "compare",
        label: "Before and after",
      },
    ],
    ["pinned", postField("pinned", "Pin to top")],
    ["role", { group: "details", field: "role", label: "My role" }],
    ["result", { group: "details", field: "result", label: "Result" }],
    [
      "player",
      { group: "media", field: "player", label: "Video or sound" },
    ],
    [
      "shows",
      { group: "media", field: "post-shows", label: "Start with" },
    ],
  ]);
  const { label, ...rest } =
    spots.get(part) ?? postField("title", "Title");
  return {
    tab: "Work",
    postId: post?.id,
    ...rest,
    label: `${place}: ${label}`,
  };
}

/**
 * Find where somebody can fix a problem.
 *
 * @param key - Key of a problem from our draft check.
 * @param docs - Draft documents.
 * @returns Settings location and field label, with post ID and step
 * position when applicable.
 */
export function spotOf(key: string, docs: SiteDocuments): Spot {
  const cut = key.indexOf(".");
  const [root, path] = [key.slice(0, cut), key.slice(cut + 1)];
  if (root === "profile") {
    return inProfile(path, docs);
  }
  if (root === "work") {
    return inWork(path, docs);
  }
  if (path === "topBar") {
    return {
      tab: "Look",
      group: "layout",
      field: "top-bar",
      label: "Top bar",
    };
  }
  const [theme = "light", name = "text"] = path.split(".");
  return {
    tab: "Look",
    group: "colours",
    field: `${theme}-${name}`,
    label: `${theme === "dark" ? "Dark" : "Light"} page: ${name}`,
  };
}
