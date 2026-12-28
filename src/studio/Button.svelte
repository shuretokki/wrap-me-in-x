<script lang="ts">
  import type { ComponentProps, Snippet } from "svelte";
  import type {
    HTMLAnchorAttributes,
    HTMLAttributes,
    HTMLButtonAttributes,
  } from "svelte/elements";
  import Glyph from "./Glyph.svelte";

  type Attributes = HTMLAttributes<HTMLElement>;
  type Props = Attributes &
    Omit<HTMLAnchorAttributes, keyof Attributes | "type"> &
    Omit<HTMLButtonAttributes, keyof Attributes> & {
      kind?: "main" | "normal" | "danger" | "final" | "quiet";
      icon?: ComponentProps<typeof Glyph>["name"] | undefined;
      busy?: boolean;
      off?: boolean;
      round?: boolean;
      /** Paint a lower face, for a bar or a message line. */
      slim?: boolean;
      children?: Snippet;
      el?: HTMLElement | undefined;
      [key: `data-${string}`]: unknown;
    };

  let {
    kind = "normal",
    icon,
    busy = false,
    off = false,
    round = false,
    slim = false,
    children,
    el = $bindable(),
    href,
    disabled,
    type = "button",
    tabindex,
    role,
    class: classes,
    onclick,
    ...attrs
  }: Props = $props();
  const blocked = $derived(off || busy || disabled === true);

  const activate: Attributes["onclick"] = (e) => {
    if (blocked) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    onclick?.(e);
  };
</script>

{#snippet body()}
  <span class="body">
    {#if icon !== undefined && !(round && busy)}
      <Glyph name={icon} />
    {/if}
    {#if busy}<span class="spinner" aria-hidden="true"></span>{/if}
    {@render children?.()}
  </span>
{/snippet}

{#if href === undefined}
  <button
    {...attrs}
    bind:this={el}
    {type}
    {disabled}
    {tabindex}
    {role}
    class={["control", classes]}
    data-kind={kind}
    data-off={off || undefined}
    data-round={round || undefined}
    data-slim={slim || undefined}
    aria-busy={busy || undefined}
    aria-disabled={blocked}
    onclick={activate}
  >
    {@render body()}
  </button>
{:else}
  <a
    {...{
      ...attrs,
      href: blocked ? undefined : href,
      role: role ?? (blocked ? "link" : undefined),
      tabindex: tabindex ?? (blocked ? 0 : undefined),
    }}
    bind:this={el}
    class={["control", classes]}
    data-kind={kind}
    data-off={off || undefined}
    data-round={round || undefined}
    data-slim={slim || undefined}
    aria-busy={busy || undefined}
    aria-disabled={blocked}
    onclick={activate}
  >
    {@render body()}
  </a>
{/if}

<style>
  .control {
    --button-face: var(--button-base, var(--color-raised));
    --button-hover: var(--color-hover);
    --button-pressed: var(--color-pressed);

    position: relative;
    isolation: isolate;
    display: flex;
    align-items: center;
    justify-content: center;
    min-block-size: var(--touch-size);
    padding-inline: var(--button-padding, var(--space-4));
    color: var(--color-ink);
    font: var(--weight-label) var(--text-label)/1.4 var(--font-button);
    text-align: center;
    text-decoration: none;
  }

  .control::before {
    position: absolute;
    z-index: -1;
    inset: 0;
    border-radius: var(--corner-control);
    background: var(--button-face);
    content: "";
    transition: transform var(--motion-press) var(--ease-settle);
  }

  .body {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--button-gap, var(--space-2));
    min-inline-size: 0;
    transition: transform var(--motion-press) var(--ease-settle);
  }

  .control:not([data-round]) {
    --glyph-size: var(--small-glyph-size);
  }

  [data-round] {
    flex: none;
    inline-size: var(--touch-size);
    block-size: var(--touch-size);
    padding: 0;
  }

  [data-slim]::before {
    inset: var(--space-1) 0;
  }

  [data-kind="main"] {
    --button-face: var(--color-ink);
  }

  [data-kind="final"] {
    --button-face: var(--color-problem);
  }

  :is([data-kind="main"], [data-kind="final"]) {
    --button-hover: color-mix(
      in srgb,
      var(--button-face),
      var(--color-page) var(--button-hover-shade-pct)
    );
    --button-pressed: color-mix(
      in srgb,
      var(--button-face),
      var(--color-page) var(--button-press-shade-pct)
    );

    color: var(--color-page);
  }

  [data-kind="danger"] {
    color: var(--color-problem);
  }

  [data-kind="quiet"] {
    --button-face: transparent;

    color: var(--color-soft);
  }

  [data-off],
  .control:disabled {
    opacity: 0.35;
  }

  [aria-disabled="true"] {
    cursor: default;
  }

  .control:focus-visible {
    outline-color: transparent;
  }

  .control:focus-visible::before {
    outline: var(--focus-width) solid var(--color-accent);
    outline-offset: var(--line-width);
  }

  [data-round]:focus-visible::before {
    outline-offset: calc(-1 * var(--focus-width));
  }

  @media (hover: hover) and (pointer: fine) {
    .control:where(:not([aria-disabled="true"])):hover::before {
      background: var(--button-hover);
    }
  }

  .control:where(:not([aria-disabled="true"])):active::before {
    background: var(--button-pressed);
  }

  .spinner {
    flex: none;
    inline-size: var(--small-glyph-size);
    block-size: var(--small-glyph-size);
    border: var(--line-width) solid currentcolor;
    border-inline-end-color: transparent;
    border-radius: var(--corner-control);
    animation: spin var(--motion-fill) linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(1turn);
    }
  }

  .control:where(:not([aria-disabled="true"])):active::before,
  .control:where(:not([aria-disabled="true"])):active .body {
    transform: scale(var(--button-press-scale));
  }

  .control:global(.studio-field)::before {
    background: transparent;
  }

  .control:global(.studio-field):focus-visible::before {
    outline: 0;
  }

  @media (prefers-reduced-motion: reduce) {
    .spinner {
      animation: none;
    }

    .control::before,
    .body {
      transition: none;
    }

    .control:where(:not([aria-disabled="true"])):active::before,
    .control:where(:not([aria-disabled="true"])):active .body {
      transform: none;
    }
  }
</style>
