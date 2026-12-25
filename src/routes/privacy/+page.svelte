<script lang="ts">
  import PageHead from "#lib/components/PageHead.svelte";
  import { contactLinks } from "#lib/content/contact.ts";
  import { playerPrivacy } from "#lib/content/player.ts";
  import PlainPage from "#templates/x/PlainPage.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const { profile } = $derived(data.site);
  const contacts = $derived(contactLinks(profile));
  const players = $derived(playerPrivacy(data.site.work));
</script>

<PageHead
  site={data.site}
  origin={data.origin}
  picture={data.share}
  title={`Privacy · ${profile.name}`}
  description={`What this site of ${profile.name} stores and shares about visitors.`}
  path="/privacy"
/>

<PlainPage site={data.site}>
  <h1>Privacy</h1>
  <p>
    This site belongs to {profile.name}. It has no accounts, no ads,
    {#if players === undefined}
      no cookies and no visitor statistics.
    {:else}
      and no visitor statistics. This site sets no cookies of its own.
    {/if}
  </p>
  <h2>What stays on your device</h2>
  <p>
    Settings remembers your choice of light or dark, and of movement.
    While a tab is open, your browser also remembers how far you
    scrolled on each page. All of this stays with you.
  </p>
  {#if profile.github !== undefined}
    <p>
      Your browser saves public GitHub data on this device for one hour.
    </p>
  {/if}
  <h2>Who else is involved</h2>
  <p>
    Cloudflare delivers this site. To do that and to block attacks, it
    handles technical details such as your IP address. Read
    <a href="https://www.cloudflare.com/privacypolicy/" rel="external"
      >Cloudflare’s privacy policy</a
    >.
  </p>
  {#if profile.github !== undefined}
    <p>
      Your browser asks GitHub for public repositories and their stars.
      When you open a GitHub tab, your browser also asks GitHub for a
      public project count and public activity. GitHub then sees your IP
      address. Read
      <a
        href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement"
        rel="external">GitHub’s privacy statement</a
      >.
    </p>
  {/if}
  <p>
    This site asks AI companies to avoid training on its content except
    for a short summary with a name, bio and page address, and companies
    may ignore that request.
  </p>
  <h2>GitHub in hosted studio</h2>
  <p>
    If you sign in with GitHub in our hosted studio, we use your
    connection to read your login, contribution calendar, public project
    count, repositories and public activity. We store these with your
    account. Hosted pages serve GitHub data from our server. Visiting a
    hosted page sends no requests to GitHub.
  </p>
  {#if players !== undefined}<p>{players}</p>{/if}
  <p>Links lead to other sites, which have rules of their own.</p>
  <h2>Questions</h2>
  <ul>
    {#each contacts as { href, text, email }, i (i)}
      <li><a {href} rel="external">{email ?? text}</a></li>
    {/each}
  </ul>
</PlainPage>
