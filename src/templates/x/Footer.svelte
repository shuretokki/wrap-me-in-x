<script lang="ts">
  import { resolve } from "$app/paths";
  import InkPicture from "../../lib/components/InkPicture.svelte";
  import type { Profile, Site } from "../../lib/content/schema";
  import CopyButton from "./CopyButton.svelte";
  import { calm } from "../../lib/motion";
  import { contactLinks } from "../../lib/content/contact";
  import KeyLink from "./KeyLink.svelte";
  import art from "./footer.webp?no-inline";

  interface Props {
    profile: Profile;
    footer: NonNullable<Site["footer"]>;
  }

  let { profile, footer }: Props = $props();
  const contacts = $derived(contactLinks(profile));
  // two buttons of one kind need names that tell them apart.
  const nameOf = ({ text, href }: (typeof contacts)[number]) =>
    contacts.length > 1
      ? `${text}: ${href.replace(/^(?:mailto:|https:\/\/)/, "")}`
      : text;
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
  <div class="top">
    <div>
      {#if footer.title !== ""}<p class="title">{footer.title}</p>{/if}
      {#if footer.text !== ""}<p class="text">{footer.text}</p>{/if}
      <div class="hello">
        {#each contacts as contact, i (i)}
          <KeyLink
            href={contact.href}
            text={contact.text}
            label={nameOf(contact)}
          />
          {#if contact.email !== undefined}
            <CopyButton
              text={contact.email}
              label="Copy email"
              name={`Copy email ${contact.email}`}
            />
          {/if}
        {/each}
      </div>
    </div>
    <a class="privacy" href={resolve("/privacy")}>Privacy</a>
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

  .privacy {
    display: inline-grid;
    align-items: center;
    min-block-size: var(--touch-size);
    margin-block-start: var(--space-2);
    color: var(--color-soft);
  }

  .scene {
    aspect-ratio: 8 / 3;
    margin-block-start: var(--space-6);
    margin-inline: calc(-1 * var(--space-4));
  }

  /* every picture fits one box, and stands on its lower edge. */
  .own {
    display: grid;
    justify-items: center;
  }

  .own :global(.picture) {
    inline-size: fit-content;
    max-inline-size: 100%;
    min-block-size: 0;
  }

  .own :global(img) {
    inline-size: auto;
    max-inline-size: 100%;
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
