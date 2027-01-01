<script lang="ts">
  import Wordmark from "#lib/components/Wordmark.svelte";
</script>

<footer>
  <div class="name" role="img" aria-label="Wrap me in X">
    <Wordmark part="full" />
  </div>
  <nav aria-label="Footer">
    <a href="/privacy" rel="external">Privacy</a>
    <a href="https://github.com/shuretokki/wrap-me-in-x">Source</a>
    <a class="top" href="#top">
      <span aria-hidden="true">↑</span>
      Back to top
    </a>
  </nav>
</footer>

<style>
  footer {
    display: grid;
    align-content: space-between;
    gap: var(--space-3);
    position: relative;
    z-index: 2;
    min-block-size: 50svh;
    padding-block: var(--space-4);
    padding-inline: var(--space-edge);
    background: var(--color-backdrop);
    color: var(--color-ink);
    scroll-snap-align: end;
    scroll-snap-stop: always;
  }

  nav {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 var(--space-4);
    border-block-start: var(--line-width) solid currentcolor;
  }

  a {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-block-size: var(--touch-size);
    color: inherit;
  }

  .top {
    margin-inline-start: auto;
  }

  .name :global(svg) {
    inline-size: auto;
    max-inline-size: 100%;
    block-size: auto;
    max-block-size: var(--space-10);
  }
</style>
