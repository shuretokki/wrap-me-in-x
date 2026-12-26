/** Our app at GitHub, which signs requests about itself. */
interface GithubApp {
  clientId: string;
  clientSecret: string;
}

/**
 * Ask GitHub to end our access to one account.
 *
 * GitHub also drops every token that our app holds for that account.
 *
 * @param app - Public ID and secret of our app at GitHub.
 * @param token - Token that GitHub gave us for this account.
 * @param signal - Stops a request that takes too long.
 * @returns Answer from GitHub, or a rejected promise without one.
 */
export function revokeGrant(
  app: GithubApp,
  token: string,
  signal: AbortSignal,
) {
  const id = encodeURIComponent(app.clientId);
  const basic = btoa(`${app.clientId}:${app.clientSecret}`);
  return fetch(`https://api.github.com/applications/${id}/grant`, {
    method: "DELETE",
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Basic ${basic}`,
      "content-type": "application/json",
      "user-agent": "Wrap-Me-in-X",
    },
    body: JSON.stringify({ access_token: token }),
    redirect: "error",
    signal,
  });
}
