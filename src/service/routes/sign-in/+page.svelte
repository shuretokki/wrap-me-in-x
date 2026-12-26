<script lang="ts">
  import "#studio/theme.css";

  let { data } = $props();
</script>

<svelte:head>
  <title>Not signed in · Wrap me in X</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<main class="studio">
  <h1>You’re not signed in</h1>
  <p>{data.reason}</p>
  <p>Your draft is still in this browser.</p>
  <a class="slim" href="/studio" rel="external">Back to studio</a>
</main>

<style>
  main {
    display: grid;
    gap: var(--space-3);
    max-inline-size: var(--space-profile-width);
    margin-inline: auto;
    padding: var(--space-6) var(--space-4) var(--space-10);
  }

  h1 {
    font-size: var(--font-profile);
  }

  a {
    justify-self: start;
    color: var(--color-ink);
    text-decoration: none;
  }
</style>
