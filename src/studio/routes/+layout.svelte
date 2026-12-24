<script lang="ts">
  import "@fontsource-variable/atkinson-hyperlegible-next";
  import "@fontsource-variable/bitcount-prop-single";
  import "@fontsource-variable/geist-pixel";
  import "@fontsource-variable/hanken-grotesk";
  import "@fontsource-variable/pixelify-sans";
  import "@fontsource/jersey-10";
  import "../../routes/app.css";
  import "../theme.css";
  import "../density.css";

  let { children } = $props();
</script>

<svelte:head>
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <meta name="robots" content="noindex" />
</svelte:head>

{@render children()}
