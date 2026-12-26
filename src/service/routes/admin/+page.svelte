<script lang="ts">
  import { createReports } from "#service/reports.svelte.ts";
  import ReportsPanel from "#service/ReportsPanel.svelte";
  import "#studio/density.css";
  import "#studio/theme.css";

  let { data } = $props();
</script>

<svelte:head>
  <title>Admin · Wrap me in X</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<main class="studio">
  <header>
    <h1>Admin</h1>
    <a class="slim" href="/studio" rel="external">Open studio</a>
  </header>
  {#key data.owner}
    <ReportsPanel
      reports={createReports(data.owner)}
      pages={data.pages}
    />
  {/key}
</main>

<style>
  main {
    display: grid;
    gap: var(--space-4);
    max-inline-size: var(--space-profile-width);
    margin-inline: auto;
    padding: var(--space-6) var(--space-4) var(--space-10);
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  h1 {
    font-size: var(--font-profile);
  }

  a {
    color: var(--color-ink);
    text-decoration: none;
  }
</style>
