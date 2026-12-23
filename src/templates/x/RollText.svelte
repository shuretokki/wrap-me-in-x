<script lang="ts">
  const LETTER_LIMIT = 24;
  const SINGLE = /^[\p{Script=Latin}\p{N}\p{P}\p{Zs}]+$/u;

  let { text }: { text: string } = $props();
  const plain = $derived(text.normalize());
  const rolls = $derived(
    plain.length <= LETTER_LIMIT && SINGLE.test(plain),
  );
</script>

{#if rolls}
  <span class="visually-hidden">{plain}</span>
  <span class="roll" aria-hidden="true">
    {#each plain as letter, idx (idx)}<span data-letter={letter}
        >{letter}</span
      >{/each}
  </span>
{:else}
  <span>{plain}</span>
{/if}
