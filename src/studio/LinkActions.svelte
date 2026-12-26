<script lang="ts">
  import { onMount } from "svelte";
  import Button from "./Button.svelte";

  let { url }: { url: string } = $props();
  let canShare = $state(false);
  let feedback = $state("");

  onMount(() => {
    canShare = typeof navigator.share === "function";
  });

  async function copyLink() {
    feedback = "";
    try {
      await navigator.clipboard.writeText(url);
      feedback = "Link copied.";
    } catch {
      feedback = "Could not copy the link. Try again.";
    }
  }

  async function shareLink() {
    feedback = "";
    try {
      await navigator.share({ url });
    } catch (err) {
      const cancelled =
        typeof err === "object" &&
        err !== null &&
        "name" in err &&
        err.name === "AbortError";
      if (!cancelled) {
        feedback = "Could not share the link. Try again.";
      }
    }
  }
</script>

<div class="links">
  <Button
    icon="eye"
    href={url}
    target="_blank"
    rel="external noopener noreferrer"
  >
    View
  </Button>
  <Button
    icon="link"
    aria-label="Copy link"
    onclick={() => void copyLink()}
  >
    Copy
  </Button>
  {#if canShare}
    <Button icon="leave" onclick={() => void shareLink()}>Share</Button>
  {/if}
</div>
<p role="status">{feedback}</p>

<style>
  .links {
    --button-padding: var(--space-1);
    --glyph-size: var(--small-glyph-size);

    display: grid;
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
    gap: var(--space-2);
    inline-size: 100%;
  }

  p {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  p:empty {
    position: absolute;
  }
</style>
