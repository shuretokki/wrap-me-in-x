<script lang="ts">
  let { group }: { group: "color" | "space" | "font" | "notch" } =
    $props();

  let tokens = $state<[string, string][]>([]);

  $effect(() => {
    const css = getComputedStyle(document.documentElement);
    tokens = Array.from(css)
      .filter((name) =>
        group === "notch"
          ? name === "--notch"
          : name.startsWith(`--${group}-`),
      )
      .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
      .map((name) => [name, css.getPropertyValue(name).trim()]);
  });
</script>

<dl>
  {#each tokens as [name, val] (name)}
    <dt><code>{name}</code></dt>
    <dd>
      {#if group === "color"}
        <span
          class="sample"
          style:background={`var(${name})`}
          aria-hidden="true"
        ></span>
      {:else if group === "space"}
        <span
          class="sample measure"
          aria-hidden="true"
          style:inline-size={`max(0px, var(${name}))`}
        ></span>
      {:else if group === "notch"}
        <span class="sample notched" aria-hidden="true"></span>
      {:else if name === "--font-text" || name === "--font-heading"}
        <p style:font-family={`var(${name})`}>Aa Bb 012</p>
      {:else}
        <p style:font-size={`var(${name})`}>Aa Bb 012</p>
      {/if}
      <code>{val}</code>
    </dd>
  {/each}
</dl>

<style>
  dd {
    margin-block-end: var(--space-4);
    margin-inline-start: 0;
    overflow-wrap: anywhere;
  }

  .sample {
    display: block;
    inline-size: var(--space-10);
    block-size: var(--space-10);
    max-inline-size: 100%;
    border: var(--line-width) solid var(--color-line);
    background: var(--color-accent);
  }

  .measure {
    block-size: var(--space-3);
    border: 0;
  }
</style>
