<script lang="ts">
  import InkPicture from "../../lib/components/InkPicture.svelte";
  import type { Profile } from "../../lib/content/schema";
  import { calm } from "../../lib/motion";
  import KeyLink from "./KeyLink.svelte";
  import sea from "./sea.webp?no-inline";

  let { profile }: { profile: Profile } = $props();
  const picture = { src: sea, alt: "", width: 640, height: 240 };
</script>

<footer class={["ending", { calm: $calm }]}>
  <p class="title">That’s everything so far.</p>
  <p class="ask">Want to build something together?</p>
  <div class="hello">
    <KeyLink href={profile.url} text="Say hi on GitHub" />
  </div>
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

  .hello {
    margin-block-start: var(--space-4);
  }

  .sea {
    aspect-ratio: 8 / 3;
    margin-block-start: var(--space-6);
    margin-inline: calc(-1 * var(--space-4));
  }

  @supports (animation-timeline: view()) {
    .ending:not(.calm) .sea {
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
