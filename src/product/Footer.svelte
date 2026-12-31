<script lang="ts">
  import Wordmark from "#lib/components/Wordmark.svelte";
</script>

<footer>
  <nav aria-label="Footer">
    <a href="/privacy" rel="external">Privacy</a>
    <a href="https://github.com/shuretokki/wrap-me-in-x">Source</a>
    <a class="top" href="#top">Back to top</a>
  </nav>
  <div class="name" role="img" aria-label="Wrap me in X">
    <Wordmark part="full" />
  </div>
</footer>

<style>
  footer {
    display: grid;
    gap: var(--space-4);
    position: relative;
    z-index: 2;
    padding-block: var(--space-4) var(--space-5);
    padding-inline: var(--space-edge);
    background: var(--color-page);
    color: var(--color-ink);
    scroll-snap-align: end;
    scroll-snap-stop: always;
  }

  nav {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 var(--space-5);
  }

  a {
    display: inline-grid;
    align-items: center;
    min-block-size: var(--touch-size);
    color: inherit;
  }

  .top {
    margin-inline-start: auto;
  }

  .name :global(svg) {
    inline-size: 100%;
    block-size: auto;
    max-block-size: var(--font-title);
  }
</style>
