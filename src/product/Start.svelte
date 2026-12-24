<script lang="ts" module>
  // our studio is an app of its own at this address.
  const STUDIO = "/studio";
</script>

<script lang="ts">
  let { large = false }: { large?: boolean } = $props();
</script>

<a class={{ large }} href={STUDIO} rel="external">Make your page</a>

<style>
  a {
    display: inline-flex;
    align-items: center;
    min-block-size: var(--touch-size);
    padding-inline: var(--space-5);
    border-radius: var(--round);
    background: var(--color-ink);
    color: var(--color-on-ink);
    font-weight: 500;
  }

  .large {
    min-block-size: var(--button-height);
    padding-inline: var(--space-7);
    font-weight: 400;
    font-size: var(--font-lead);
    letter-spacing: var(--track-text);
  }

  @media (hover: hover) {
    a:hover {
      background: var(--color-on-ink);
      color: var(--color-ink);
    }
  }
</style>
