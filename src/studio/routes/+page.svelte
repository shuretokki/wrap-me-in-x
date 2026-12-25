<script lang="ts">
  import content from "virtual:site";
  import Studio from "#studio/Studio.svelte";
  import "#studio/density.css";
  import "#studio/theme.css";
</script>

<svelte:head>
  <title>Studio</title>
</svelte:head>

{#if "error" in content}
  <p role="alert">{content.error}</p>
{:else}
  <Studio start={content.docs} />
{/if}

<style>
  :global(:root, body) {
    overflow: hidden;
    overscroll-behavior: none;
  }
</style>
