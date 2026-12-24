<script lang="ts">
  import InkPicture from "../../lib/components/InkPicture.svelte";
  import type { Profile, Site } from "../../lib/content/schema";
  import CopyButton from "./CopyButton.svelte";
  import { calm } from "../../lib/motion";
  import { contactLink } from "../../lib/content/contact";
  import { fillWidth } from "./fit";
  import KeyLink from "./KeyLink.svelte";
  import art from "./footer.webp?no-inline";

  interface Props {
    profile: Profile;
    footer: NonNullable<Site["footer"]>;
  }

  const SHORT_WORD = 6;
  const MIDDLE_WORD = 12;
  let { profile, footer }: Props = $props();
  const contact = $derived(contactLink(profile));
  /** A close size for this many letters, until we can measure. */
  const size = $derived.by(() => {
    const { length } = footer.word;
    if (length <= SHORT_WORD) {
      return "short";
    }
    return length <= MIDDLE_WORD ? "middle" : "long";
  });
  const picture = $derived.by(() => {
    if (footer.image === "none") {
      return undefined;
    }
    return footer.image === "default"
      ? { src: art, alt: "", width: 640, height: 240 }
      : { ...footer.image, alt: "" };
  });
</script>

{#snippet links()}
  {#if footer.links.length > 0}
    <ul class="links">
      {#each footer.links as { url, text }, i (i)}
        <li><a href={url} rel="external">{text}</a></li>
      {/each}
    </ul>
  {/if}
{/snippet}

<footer class={["footer", footer.layout, { calm: $calm }]}>
  <div class="top">
    <div>
      {#if footer.title !== ""}<p class="title">{footer.title}</p>{/if}
      {#if footer.text !== ""}<p class="text">{footer.text}</p>{/if}
      <div class="hello">
        <KeyLink href={contact.href} text={contact.text} />
        {#if contact.email !== undefined}
          <CopyButton text={contact.email} label="Copy email" />
        {/if}
      </div>
    </div>
    {@render links()}
  </div>
  {#if picture !== undefined}
    {#key picture.src}
      <div class={["scene", { own: footer.image !== "default" }]}>
        <InkPicture
          {picture}
          effect={footer.effect}
          shows={footer.image === "default" ? "shader" : undefined}
          decorative
        />
      </div>
    {/key}
  {/if}
  {#if footer.layout === "big"}
    <p class={["word", footer.style]}>
      <span class={size} {@attach fillWidth}>{footer.word}</span>
    </p>
  {/if}
</footer>

<style>
  .footer {
    overflow: hidden;
    margin-block-start: auto;
    padding: var(--space-10) var(--space-4) 0;
  }

  .title,
  .text {
    overflow-wrap: anywhere;
  }

  .title {
    font: 600 var(--font-profile)/1.2 var(--font-heading);
  }

  .text {
    margin-block-start: var(--space-1);
    color: var(--color-soft);
  }

  .hello {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-4);
    margin-block-start: var(--space-4);
  }

  .top:last-child {
    margin-block-end: var(--space-10);
  }

  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-5);
    margin-block-start: var(--space-4);
  }

  .links a {
    display: inline-grid;
    place-items: center;
    min-inline-size: var(--open-button-size);
    min-block-size: var(--touch-size);
    color: inherit;
    overflow-wrap: anywhere;
    text-decoration: none;
  }

  .scene {
    aspect-ratio: 8 / 3;
    margin-block-start: var(--space-6);
    margin-inline: calc(-1 * var(--space-4));
  }

  /* a picture of your own keeps its whole height. */
  .own {
    aspect-ratio: auto;
  }

  .own :global(:is(.picture, img)) {
    block-size: auto;
  }

  .big .top {
    display: grid;
    grid-template-columns: minmax(0, 1fr) fit-content(40%);
    gap: var(--space-6);
  }

  .big .title {
    font: 600 var(--font-name-bar)/1.3 var(--font-heading);
  }

  .big .links {
    display: grid;
    align-content: start;
    margin: 0;
  }

  .word {
    container-type: inline-size;
    margin-block-start: var(--space-10);
    margin-inline: calc(-1 * var(--space-4));
    padding-block-end: var(--space-2);
    font: 600 var(--font-profile)/0.9 var(--font-heading);
    font-variant-ligatures: none;
    white-space: nowrap;
  }

  .word span {
    display: block;
    inline-size: fit-content;
    padding-inline: var(--space-2);
  }

  .word .short {
    font-size: var(--font-word-short);
  }

  .word .middle {
    font-size: var(--font-word-middle);
  }

  .word .long {
    font-size: var(--font-word-long);
  }

  .scene + .word {
    margin-block-start: 0;
  }

  /* a band cuts off its text, as if it went on below this page. */
  .band {
    padding-block: var(--space-4) 0;
    background: var(--color-accent);
    color: var(--color-on-accent);
  }

  .band span {
    overflow: clip;
    block-size: 0.68em;
  }

  .centered {
    text-align: center;
  }

  .centered :is(.hello, .links) {
    justify-content: center;
  }

  @media (hover: hover) and (pointer: fine) {
    .links a:hover {
      color: var(--color-accent);
    }
  }

  @supports (animation-timeline: view()) {
    .footer:not(.calm) .scene {
      animation: rise linear both;
      animation-timeline: view();
      animation-range: entry 0% entry 100%;
    }
  }

  @keyframes rise {
    from {
      transform: translateY(60%);
    }
  }
</style>
