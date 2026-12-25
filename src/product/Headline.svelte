<script lang="ts">
  import { get } from "svelte/store";
  import { calm, playTogether } from "#lib/motion.ts";

  const LETTER_DELAY_MS = 22;

  interface Props {
    lines: ReadonlyArray<string>;
    /** Whether its letters stand, or wait below their line. */
    on: boolean;
  }

  let { lines, on }: Props = $props();
  let heading: HTMLElement;
  let was = false;
  let entering = false;

  $effect(() => {
    const [show, hide] = [on && !was, !on && was];
    was = on;
    const cut = entering;
    entering = show;
    // letters that never arrived have no place to leave from.
    if (!(show || (hide && !cut)) || get(calm)) {
      return undefined;
    }
    const below = { transform: "translateY(105%)" };
    const above = { transform: "translateY(-105%)" };
    const stands = { transform: "none" };
    const letters = heading.querySelectorAll<HTMLElement>("[data-i]");
    const run = playTogether(
      Array.from(letters, (element, i) => ({
        element,
        frames: show ? [below, stands] : [stands, above],
        delay: show ? i * LETTER_DELAY_MS : 0,
      })),
      show ? "roll" : "base",
      show ? "settle" : "travel",
    );
    void run.finished.then(() => {
      entering &&= !on;
      run.clear();
    });
    return run.clear;
  });
</script>

<h2 bind:this={heading} class={{ on }}>
  <span class="visually-hidden">{lines.join(" ")}</span>
  {#each lines as line, row (row)}
    <span class="line" aria-hidden="true">
      {#each line as letter, i (i)}<span data-i>{letter}</span>{/each}
    </span>
  {/each}
</h2>

<style>
  h2 {
    font: 700 var(--font-headline) / 1 var(--font-heading);
    letter-spacing: var(--tracking-large);
  }

  .line {
    display: block;
    overflow: clip;
    white-space: pre;
  }

  .line > span {
    display: inline-block;
    transform: translateY(105%);
  }

  .on > .line > span {
    transform: none;
  }

  @media (height < 30em) {
    .line {
      display: inline-block;
      margin-inline-end: var(--space-4);
    }
  }
</style>
