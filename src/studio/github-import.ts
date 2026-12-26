import type { GithubRepo } from "#boundary/github.ts";
import type { Work } from "#lib/content/schema.ts";

/**
 * List repository details for an import row.
 *
 * @param repo - Repository from GitHub.
 * @returns An English star count, after any nonempty description.
 */
export function notesOf(repo: GithubRepo) {
  const { description, stargazers_count: count } = repo;
  const unit = count === 1 ? "star" : "stars";
  const stars = `${count.toLocaleString("en")} ${unit}`;
  return description === null || description === ""
    ? [stars]
    : [description, stars];
}

/**
 * Start a post from a public repository.
 *
 * Use repository creation month for post date. Include a homepage link
 * only for HTTPS URLs.
 *
 * @param repo - Repository from GitHub.
 * @returns A draft post with a new ID and a repository link.
 */
export function postFrom(repo: GithubRepo): Work {
  const home = URL.parse(repo.homepage ?? "");
  const links = [{ url: repo.html_url }];
  if (home?.protocol === "https:") {
    links.unshift({ url: home.href });
  }
  const text = repo.description?.trim() ?? "";
  const lang = repo.language?.trim() ?? "";
  return {
    id: crypto.randomUUID(),
    title: repo.name,
    text: text === "" ? undefined : text,
    date: repo.created_at.slice(0, 7),
    links,
    credits: lang === "" ? [] : [{ label: "Tools", value: lang }],
    pictures: [],
  };
}
