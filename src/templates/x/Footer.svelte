<script lang="ts">
  import InkPicture from "../../lib/components/InkPicture.svelte";
  import type { Profile, Site } from "../../lib/content/schema";
  import CopyButton from "./CopyButton.svelte";
  import { calm } from "../../lib/motion";
  import { contactLink } from "../../lib/content/contact";
  import KeyLink from "./KeyLink.svelte";
  import art from "./footer.webp?no-inline";

  interface Props {
    profile: Profile;
    footer: NonNullable<Site["footer"]>;
  }

  let { profile, footer }: Props = $props();
  const contact = $derived(contactLink(profile));
  const picture = $derived.by(() => {
    if (footer.image === "none") {
      return undefined;
    }
    return footer.image === "default"
      ? { src: art, alt: "", width: 640, height: 240 }
      : { ...footer.image, alt: "" };
  });
</script>

<footer class={["footer", footer.layout, { calm: $calm }]}>
  {#if footer.title !== ""}<p class="title">{footer.title}</p>{/if}
  {#if footer.text !== ""}<p class="text">{footer.text}</p>{/if}
  <div class="hello">
    <KeyLink href={contact.href} text={contact.text} />
    {#if contact.email !== undefined}
      <CopyButton text={contact.email} label="Copy email" />
    {/if}
  </div>
  {#if picture !== undefined}
    {#key picture.src}
      <div class={["scene", { own: footer.image !== "default" }]}>
        <InkPicture
          {picture}
          shows={footer.image === "default" ? "shader" : undefined}
          decorative
        />
      </div>
    {/key}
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

  .hello:last-child {
    margin-block-end: var(--space-10);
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

  .big {
    container-type: inline-size;
  }

  .big .title {
    font-size: var(--font-footer-big);
    line-height: 0.9;
    text-wrap: balance;
  }

  .big .text {
    margin-block-start: var(--space-4);
  }

  .centered {
    text-align: center;
  }

  .centered .hello {
    justify-content: center;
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
