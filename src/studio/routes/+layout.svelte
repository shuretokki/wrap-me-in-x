<script lang="ts">
  import "../../lib/look/every-font";
  import icon from "../../lib/components/mark.svg";
  import "../../routes/app.css";

  let { children } = $props();
</script>

<svelte:head>
  <link rel="icon" href={icon} type="image/svg+xml" />
  <meta name="robots" content="noindex" />
</svelte:head>

{@render children()}
