<script lang="ts">
  import { onDestroy } from "svelte";
  import type {
    Profile,
    Project,
  } from "../../lib/content/schema";
  import Icon from "./Icon.svelte";
  import InkPicture from "../../lib/components/InkPicture.svelte";
  import MiniAvatar from "./MiniAvatar.svelte";
  import { playOnEnter } from "./play";
  import RollText from "./RollText.svelte";

  interface Props {
    project: Project;
    author: Profile;
    onopen: () => void;
    first?: boolean;
    media?: boolean;
    viewed?: boolean;
  }

  const COPY_STATUS_MS = 1600;
  const date = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  let {
    project,
    author,
    onopen,
    first = false,
    media = false,
    viewed = false,
  }: Props = $props();
  let status = $state("");
  let copied = $state(false);
  let reset: ReturnType<typeof setTimeout> | undefined;
  let trigger: HTMLButtonElement;
  let heading = $state<HTMLElement | null>();
  onDestroy(() => clearTimeout(reset));

  /**
   * Find this post's picture button.
   *
   * @returns Button that opens this picture.
   */
  export function pictureButton() {
    return trigger;
  }

  /**
   * Find this post's title on its picture.
   *
   * @returns Title element, or undefined in our media grid.
   */
  export function title() {
    return heading ?? undefined;
  }

  async function copy() {
    clearTimeout(reset);
    copied = true;
    status = await Promise.resolve()
      .then(() => navigator.clipboard.writeText(project.url))
      .then(
        () => "Copied",
        () => "Copy blocked",
      );
    reset = setTimeout(() => {
      status = "";
    }, COPY_STATUS_MS);
  }
</script>

{#snippet art()}
  <div class={["art notched", { first, media, viewed }]}>
    <button
      bind:this={trigger}
      type="button"
      aria-label={`Open ${project.name}`}
      onclick={onopen}
    >
      <InkPicture picture={project.picture} />
    </button>
    {#if !media}
      <span class="open"><Icon name="plus" /></span>
      <h2 bind:this={heading}>{project.name}</h2>
    {/if}
  </div>
{/snippet}

{#if media}
  {@render art()}
{:else}
  <article>
    <MiniAvatar src={author.avatar.src} />
    <div>
      <p class="by">
        <b>{author.name}</b>
        <span>
          @{author.handle} ·
          <time datetime={project.date}>
            {date.format(new Date(project.date))}
          </time>
        </span>
      </p>
      <p class="text">{project.text}</p>
      {@render art()}
      <div class="actions">
        <a
          href={project.url}
          rel="external"
          aria-label={`Code for ${project.name} on GitHub`}
          {@attach playOnEnter}
        >
          <span class="trail">
            <Icon name="github" />
            <span class="word"><RollText text="Code" /></span>
          </span>
        </a>
        {#if project.link}
          <a
            href={project.link.url}
            rel="external"
            aria-label={`${project.link.label} for ${project.name}`}
            {@attach playOnEnter}
          >
            <span class="trail">
              <Icon name="external" />
              <RollText text={project.link.label} />
            </span>
          </a>
        {/if}
        <a
          href={`${project.url}/stargazers`}
          rel="external"
          aria-label={`${project.stars} GitHub ${project.stars === 1 ? "star" : "stars"}`}
          {@attach playOnEnter}
        >
          <span class="trail">
            <Icon name="star" />
            <b><RollText text={String(project.stars)} /></b>
          </span>
        </a>
        <button
          type="button"
          aria-label={`Copy link to ${project.name}`}
          onclick={copy}
          {@attach playOnEnter}
        >
          <span class={["trail", { done: status === "Copied" }]}>
            <Icon name="link" />
            {#key status}
              <span class={["word", { arrive: copied }]}>
                <RollText text={status || "Copy link"} />
              </span>
            {/key}
          </span>
        </button>
        <span class="visually-hidden" role="status">{status}</span
        >
      </div>
    </div>
  </article>
{/if}

<style>
  article {
    display: grid;
    grid-template-columns: var(--mini-avatar-size) minmax(0, 1fr);
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4) var(--space-1);
    border-block-end: var(--line-width) solid var(--color-line);
  }

  .by {
    line-height: 1.35;
  }

  .by span,
  .actions {
    color: var(--color-soft);
  }

  time {
    white-space: nowrap;
  }

  .text {
    text-wrap: pretty;
  }

  .art {
    position: relative;
    container-type: inline-size;
    aspect-ratio: 16 / 10;
    margin-block-start: var(--space-3);
  }

  .first,
  .media {
    aspect-ratio: 1;
  }

  .media {
    margin-block-start: 0;
  }

  .art button {
    display: block;
    inline-size: 100%;
    block-size: 100%;
  }

  .open,
  h2 {
    position: absolute;
    background: var(--color-page);
    pointer-events: none;
    transition: opacity var(--motion-quick) var(--ease-settle);
  }

  .open {
    inset-inline-end: var(--space-3);
    inset-block-start: var(--space-3);
    display: grid;
    place-items: center;
    inline-size: var(--open-button-size);
    block-size: var(--open-button-size);
    clip-path: var(--notch);
  }

  .viewed .open {
    opacity: 0;
  }

  h2 {
    inset-inline-start: 0;
    inset-block-end: 0;
    max-inline-size: 100%;
    padding-inline: var(--space-3);
    box-shadow: var(--shadow-paper);
    font: 600 var(--font-post-title)/1.4 var(--font-pixel);
    font-variant-ligatures: none;
    overflow-wrap: anywhere;
  }

  .actions {
    display: flex;
    justify-content: space-between;
    margin-block-start: var(--space-1);
  }

  .actions :is(a, button) {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    min-block-size: var(--touch-size);
    padding-inline: var(--space-1);
    color: inherit;
    text-decoration: none;
  }

  .actions a {
    overflow-wrap: anywhere;
  }

  @media (width <= 26.25em) {
    .actions .word {
      display: none;
    }
  }

  @media (hover: hover) and (pointer: fine) {
    .actions :is(a, button):hover,
    .art:hover h2 {
      color: var(--color-lapis);
    }

    .art:hover .open {
      background: var(--color-lapis);
      color: var(--color-on-lapis);
    }
  }
</style>
