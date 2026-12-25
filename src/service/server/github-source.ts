import { err, ok } from "neverthrow";
import type { Result } from "neverthrow";
import {
  readGithubRepos,
  readGithubTotals,
} from "../../boundary/github";
import type { GithubRepo, GithubTotals } from "../../boundary/github";
import { requestCalendar } from "../../boundary/github-calendar";
import type { CalendarFailure } from "../../boundary/github-calendar";
import { readGithubEvents } from "../../boundary/github-events";
import type { GithubSnapshot } from "../../boundary/github-snapshot";
import { auth } from "./auth";
import { database } from "./database";
import { githubReader } from "./github";

export const readGithub = githubReader(
  database,
  async (
    userId,
    accountId,
  ): Promise<Result<GithubSnapshot<GithubRepo>, CalendarFailure>> => {
    const { accessToken } = await auth().api.getAccessToken({
      body: { accountId, userId },
    });
    if (accessToken === "") {
      return err("refused");
    }
    const cal = await requestCalendar(accessToken);
    if (cal.isErr()) {
      return err(cal.error);
    }
    const { login } = cal.value;
    const [counts, projects, events] = await Promise.all([
      readGithubTotals(login, accessToken),
      readGithubRepos(login, accessToken),
      readGithubEvents(login, accessToken),
    ]);
    if (counts.isErr() || projects.isErr() || events.isErr()) {
      const refused = [counts, projects, events].some(
        (res) => res.isErr() && res.error === "refused",
      );
      return err(refused ? "refused" : "unavailable");
    }
    const { followers, following, public_repos } = counts.value;
    const totals: GithubTotals = { followers, following };
    if (public_repos !== undefined) {
      totals.public_repos = public_repos;
    }
    const repos = projects.value.repos.map((repo) => ({
      name: repo.name,
      html_url: repo.html_url,
      stargazers_count: repo.stargazers_count,
      description: repo.description,
      language: repo.language,
      homepage: repo.homepage,
      created_at: repo.created_at,
      pushed_at: repo.pushed_at,
      fork: repo.fork,
      archived: repo.archived,
    }));
    return ok({
      ...cal.value,
      counts: totals,
      projects: { repos, limited: projects.value.limited },
      events: events.value,
    });
  },
);
