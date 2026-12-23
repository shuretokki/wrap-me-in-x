<script lang="ts">
  import InkPicture from "../../lib/components/InkPicture.svelte";
  import type { Profile } from "../../lib/content/schema";
  import { calm } from "../../lib/motion";
  import sea from "./sea.webp?no-inline";

  let { profile }: { profile: Profile } = $props();
  const picture = { src: sea, alt: "", width: 640, height: 240 };
</script>

<footer class={["ending", { calm: $calm }]}>
  <p class="title">That’s everything so far.</p>
  <p class="ask">Want to build something together?</p>
  <a class="notched" href={profile.url} rel="external"
    >Say hi on GitHub</a
  >
  <div class="sea"><InkPicture {picture} decorative /></div>
</footer>

<style>
  .ending {
    overflow: hidden;
    margin-block-start: auto;
    padding: var(--space-10) var(--space-4) 0;
  }

  .title {
    font: 600 var(--font-profile)/1.2 var(--font-pixel);
  }

  .ask {
    margin-block-start: var(--space-1);
    color: var(--color-soft);
  }

  a {
    position: relative;
    display: block;
    inline-size: max-content;
    margin-block-start: var(--space-4);
    padding: var(--space-2) var(--space-5);
    background: var(--color-ink);
    color: var(--color-page);
    font: 600 var(--font-action)/1.4 var(--font-pixel);
    text-decoration: none;
  }

  .sea {
    aspect-ratio: 8 / 3;
    margin-block-start: var(--space-6);
    margin-inline: calc(-1 * var(--space-4));
  }

  @media (prefers-reduced-motion: no-preference) {
    @supports (animation-timeline: view()) {
      .ending:not(.calm) .sea {
        animation: rise linear both;
        animation-timeline: view();
        animation-range: entry 0% entry 100%;
      }
    }
  }

  @keyframes rise {
    from {
      transform: translateY(60%);
    }
  }

  @media (hover: hover) and (pointer: fine) {
    a:hover {
      background: var(--color-lapis);
      color: var(--color-on-lapis);
    }
  }
</style>
