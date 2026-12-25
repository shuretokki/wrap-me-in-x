<script module lang="ts">
  let stopPlaying: (() => void) | undefined;
</script>

<script lang="ts">
  import { flushSync, onDestroy } from "svelte";
  import type { Snippet } from "svelte";
  import type { readPlayer } from "#lib/content/player.ts";
  import Icon from "./Icon.svelte";

  interface Props {
    address: string;
    title: string;
    player: NonNullable<ReturnType<typeof readPlayer>>;
    playable: boolean;
    /** Pictures that share one frame with this player. */
    pictures?: Snippet | undefined;
  }

  const permissions = {
    YouTube:
      "autoplay; encrypted-media; fullscreen; picture-in-picture",
    Vimeo: "autoplay; encrypted-media; fullscreen; picture-in-picture",
    Spotify:
      "autoplay; clipboard-write; encrypted-media; fullscreen; " +
      "picture-in-picture",
    SoundCloud: "autoplay",
  };

  let { address, title, player, playable, pictures }: Props = $props();
  const notice = $props.id();
  let active = $state(false);
  let frame = $state<HTMLIFrameElement>();

  function stop() {
    active = false;
  }

  function play() {
    if (!playable) {
      return;
    }
    flushSync(() => {
      stopPlaying?.();
      stopPlaying = stop;
      active = true;
    });
    frame?.focus({ preventScroll: true });
  }

  onDestroy(() => {
    if (stopPlaying === stop) {
      stopPlaying = undefined;
    }
  });
</script>

<div class="frame shaped large">
  <div class={["player", player.box]}>
    {#if active}
      <iframe
        bind:this={frame}
        title={`${player.title}: ${title}`}
        src={player.src}
        allow={permissions[player.service]}
        allowfullscreen={player.service !== "SoundCloud"}
        referrerpolicy="strict-origin-when-cross-origin"
      ></iframe>
    {:else}
      <button
        type="button"
        aria-label={`Play on ${player.service}: ${title}`}
        aria-describedby={notice}
        onclick={play}
      >
        <span class="play shaped">
          <Icon name="play" />
          Play on {player.service}
        </span>
      </button>
    {/if}
  </div>
  {@render pictures?.()}
</div>
<p id={notice} class={["notice", { active }]}>
  Press Play to connect to {player.service}.
  {#if player.service === "Spotify"}It may set cookies.{/if}
</p>
<a
  class="open"
  href={address}
  rel="external"
  aria-label={`Open on ${player.service}: ${title}`}
>
  Open on {player.service}
</a>

<style>
  .frame {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-1);
    inline-size: 100%;
    margin-block-start: var(--space-3);
  }

  .player {
    position: relative;
    inline-size: 100%;
    background: var(--color-line);
  }

  .frame:has(> .shorts:only-child) {
    inline-size: fit-content;
    grid-template-columns: auto;
  }

  .video {
    aspect-ratio: 16 / 9;
  }

  .video,
  .shorts {
    min-block-size: var(--video-min-height);
  }

  .shorts {
    justify-self: center;
    inline-size: min(100%, var(--shorts-max-height) * 9 / 16);
    aspect-ratio: 9 / 16;
  }

  .spotify-compact {
    block-size: var(--spotify-compact-height);
  }

  .spotify-full {
    block-size: var(--spotify-full-height);
  }

  .soundcloud-track {
    block-size: var(--soundcloud-track-height);
  }

  .soundcloud-set {
    block-size: var(--soundcloud-set-height);
  }

  .player > :is(iframe, button) {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    border: 0;
  }

  button {
    display: grid;
    place-items: center;
  }

  .play {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-block-size: var(--touch-size);
    padding-inline: var(--space-4);
    background: var(--color-ink);
    color: var(--color-page);
    font-weight: 600;
  }

  @media (hover: hover) and (pointer: fine) {
    button:hover .play {
      background: var(--color-accent);
    }
  }

  .notice {
    margin-block-start: var(--space-1);
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  .notice.active {
    visibility: hidden;
  }

  .open {
    display: inline-flex;
    align-items: center;
    min-inline-size: var(--touch-size);
    min-block-size: var(--touch-size);
    color: var(--color-soft);
  }
</style>
