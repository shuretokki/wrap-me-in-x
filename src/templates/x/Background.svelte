<script lang="ts">
  import InkPicture from "../../lib/components/InkPicture.svelte";
  import type { Site } from "../../lib/content/schema";

  let { background }: { background: Site["background"] } = $props();

  // a new site arrives with each edit, and only a new name may
  // start a shader again.
  const shader = $derived(background.shader);
  const moving = $derived(
    background.image === undefined
      ? background.effect === "shader"
      : background.overlay,
  );

  function attachShader(name: Site["background"]["shader"]) {
    return (el: HTMLCanvasElement) => {
      let active = true;
      let detach: (() => void) | void;
      void Promise.all([
        import("../../lib/ink/background"),
        import("../../lib/ink/backgrounds"),
      ]).then(([{ shaderBackground }, { backgrounds }]) => {
        if (active) {
          detach = shaderBackground(
            backgrounds[name],
            () => background,
          )(el);
        }
      });
      return () => {
        active = false;
        detach?.();
      };
    };
  }
</script>

{#if background.image !== undefined}
  <div class="background shown" aria-hidden="true">
    <InkPicture
      picture={{ ...background.image, alt: "" }}
      effect={{ ...background, shows: "shader", tap: false }}
    />
  </div>
{/if}
{#if moving}
  {#key shader}
    <canvas
      class={[
        "background",
        { overlay: background.image !== undefined },
      ]}
      aria-hidden="true"
      {@attach attachShader(shader)}
    ></canvas>
  {/key}
{/if}

<style>
  .background {
    position: fixed;
    inset: 0;
    display: block;
    inline-size: 100%;
    block-size: 100%;
    color: var(--color-background);
    background-color: var(--color-page);
    object-fit: cover;
    image-rendering: pixelated;
    pointer-events: none;
    opacity: 0;
    transition: opacity var(--motion-reveal) ease-in-out;
  }

  .shown,
  .background:global([data-drawn]) {
    opacity: var(--background-strength);
  }

  .overlay {
    background-color: var(--color-page);
    color: var(--color-picture);
    mix-blend-mode: var(--background-blend);
  }

  @media (width < 40em) {
    .background {
      display: none;
    }
  }
</style>
