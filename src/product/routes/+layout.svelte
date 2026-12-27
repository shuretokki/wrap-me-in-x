<script lang="ts">
  import icon from "#lib/components/mark.svg";
  import "#routes/app.css";
  import Frame from "#product/Frame.svelte";

  let { children } = $props();
</script>

<svelte:head>
  <link rel="icon" href={icon} type="image/svg+xml" />
</svelte:head>

<Frame {children} />
