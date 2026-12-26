<script lang="ts">
  let {
    pages,
    address,
    problem,
    onchange,
    readonly = false,
  }: {
    pages: string;
    address: string;
    problem?: string | undefined;
    onchange?: ((val: string) => void) | undefined;
    readonly?: boolean;
  } = $props();
  const uid = $props.id();
  const host = $derived(URL.parse(pages)?.host);
</script>

<div class="address">
  {#if host !== undefined}<p class="host">{host}/</p>{/if}
  {#if onchange !== undefined}
    <label class="visually-hidden" for={uid}>Address</label>
    <input
      id={uid}
      name="address"
      data-field="address"
      value={address}
      {readonly}
      maxlength={30}
      autocapitalize="none"
      spellcheck={false}
      aria-invalid={problem === undefined ? undefined : true}
      aria-describedby={problem === undefined
        ? `${uid}-hint`
        : `${uid}-hint ${uid}-problem`}
      oninput={(e) => onchange?.(e.currentTarget.value)}
    />
    <p class="hint" id={`${uid}-hint`}>
      3 to 30 letters, digits and hyphens.
    </p>
    <p class="problem" id={`${uid}-problem`} role="status">{problem}</p>
  {:else}
    <p class="value">{address}</p>
  {/if}
</div>

<style>
  .address {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-1);
  }

  .host,
  .hint {
    color: var(--color-soft);
    overflow-wrap: anywhere;
  }

  .value,
  input {
    font: 600 var(--font-address) / 1.1 var(--font-heading);
  }

  .value {
    overflow-wrap: anywhere;
  }

  input {
    inline-size: 100%;
    min-block-size: var(--touch-size);
    border: var(--line-width) solid var(--color-line);
    border-radius: var(--space-3);
    padding: var(--space-2);
    background: var(--color-raised);
    color: var(--color-ink);
  }

  [aria-invalid="true"] {
    border-color: var(--color-problem);
  }

  .hint,
  .problem {
    font-size: var(--font-note);
  }

  .problem {
    color: var(--color-problem);
  }

  .problem:empty {
    position: absolute;
  }
</style>
