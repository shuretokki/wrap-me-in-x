import { postName } from "#lib/content/post-name.ts";
import { contactSchema } from "#lib/content/schema.ts";
import type { SiteDocuments } from "#lib/content/site.ts";
import type { Tab } from "./groups";

/** Where somebody fixes one problem. */
export interface Spot {
  tab: Tab;
  group: string;
  /** Name of a field, as its data-field attribute holds it. */
  field: string;
  /** Position of a post, for problems inside one. */
  post?: number;
  label: string;
}

const profile = (
  group: string,
  field: string,
  label: string,
): Spot => ({ tab: "Profile", group, field, label });

const fixed = new Map([
  ["name", profile("text", "name", "Name")],
  ["handle", profile("text", "handle", "Handle")],
  ["bio", profile("text", "bio", "Bio")],
  ["cv", profile("details", "cv", "CV")],
  [
    "githubTab.shown",
    {
      tab: "Integrations",
      group: "github",
      field: "github-shown",
      label: "Show a GitHub tab",
    } satisfies Spot,
  ],
  [
    "githubTab.projects",
    {
      tab: "Integrations",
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
      group: "text",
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
    return profile("details", `contact-${Math.max(0, at)}`, "Contact");
  }
  const [, link] = /^links\.(\d+)/.exec(path) ?? [];
  if (link !== undefined) {
    const label = `Link ${Number(link) + 1}`;
    return profile("details", `social-${link}`, label);
  }
  const [, role] = /^experience\.(\d+)/.exec(path) ?? [];
  if (role !== undefined) {
    const label = `Role ${Number(role) + 1}`;
    return profile("experience", `role-${role}`, label);
  }
  return fixed.get(path) ?? profile("text", "name", "Profile");
}

const inText = (field: string, label: string) => ({
  group: "text",
  field,
  label,
});

function inWork(path: string, docs: SiteDocuments): Spot {
  const [idx = "0", part = "title", row = "0", name] = path.split(".");
  const post = Number(idx);
  const place = postName(docs.work[post]);
  const nth = Number(row) + 1;
  const spots = new Map([
    ["steps", { group: "thread", field: "step-text", label: "Thread" }],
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
        group: "credits",
        field:
          name === "value" ? `credit-value-${row}` : `credit-${row}`,
        label: `Credit ${nth}`,
      },
    ],
    ["date", inText("date", "When")],
    ["text", inText("text", "About it")],
    [
      "compare",
      {
        group: "pictures",
        field: "compare",
        label: "Before and after",
      },
    ],
    ["pinned", inText("pinned", "Pin to top")],
    ["role", inText("role", "My role")],
    ["result", inText("result", "Result")],
    [
      "player",
      { group: "player", field: "player", label: "Video or sound" },
    ],
  ]);
  const { label, ...rest } =
    spots.get(part) ?? inText("title", "Title");
  return { tab: "Work", post, ...rest, label: `${place}: ${label}` };
}

/**
 * Find where somebody can fix a problem.
 *
 * @param key - Key of a problem from our draft check.
 * @param docs - Draft documents.
 * @returns Tab, group and field, with a name people know.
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
