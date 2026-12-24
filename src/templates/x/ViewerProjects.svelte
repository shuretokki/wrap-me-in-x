<script lang="ts">
  import { calm } from "../../lib/motion";
  import Icon from "./Icon.svelte";

  interface Props {
    /** Whether a picture has opened. */
    shown: boolean;
    previous: string;
    next: string;
    /** Such as "2 / 5", or nothing for a single picture. */
    place: string | undefined;
    onstep: (by: number) => void;
  }

  let { shown, previous, next, place, onstep }: Props = $props();
</script>

<nav class={{ shown, calm: $calm }} aria-label="Projects">
  <button
    type="button"
    aria-label={`Previous project: ${previous}`}
    onclick={() => onstep(-1)}
  >
    <Icon name="left" /><span>{previous}</span>
  </button>
  <p>{place}</p>
  <button
    type="button"
    aria-label={`Next project: ${next}`}
    onclick={() => onstep(1)}
  >
    <span>{next}</span><Icon name="right" />
  </button>
</nav>

<style>
  nav {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    align-items: center;
    gap: var(--space-3);
    min-block-size: var(--tab-height);
    border-block-start: var(--line-width) solid var(--color-line);
    padding-inline: var(--space-4);
    background: var(--color-page);
    opacity: 0;
    transition: opacity var(--motion-quick) var(--ease-settle);
  }

  .shown {
    opacity: 1;
    transition-delay: calc(var(--motion-grow) / 2);
    transition-duration: var(--motion-base);
  }

  .calm {
    transition-delay: 0ms;
  }

  button {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-inline-size: var(--touch-size);
    max-inline-size: 100%;
    min-block-size: var(--touch-size);
    font: 600 var(--font-body)/1.4 var(--font-button);
  }

  button:last-child {
    justify-self: end;
  }

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  p {
    color: var(--color-soft);
    font-variant-numeric: tabular-nums;
  }

  @media (hover: hover) and (pointer: fine) {
    button:hover {
      color: var(--color-accent);
    }
  }
</style>
