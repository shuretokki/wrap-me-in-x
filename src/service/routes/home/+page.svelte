<script lang="ts">
  import "#studio/density.css";
  import StartPage from "#studio/StartPage.svelte";
  import "#studio/theme.css";

  let { data } = $props();
</script>

<svelte:head>
  <title>Your page · Wrap me in X</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<StartPage visits={data.visits} />
