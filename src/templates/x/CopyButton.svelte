<script lang="ts">
  import { onDestroy } from "svelte";
  import Icon from "./Icon.svelte";
  import { playOnEnter } from "./play";
  import RollText from "./RollText.svelte";

  interface Props {
    /** What a visitor copies. */
    text: string;
    label: string;
    /** Longer name for screen readers. */
    name?: string;
  }

  const STATUS_MS = 1600;
  let { text, label, name = label }: Props = $props();
  let status = $state("");
  let copied = $state(false);
  let reset: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => clearTimeout(reset));

  async function copy() {
    clearTimeout(reset);
    copied = true;
    status = await Promise.resolve()
      .then(() => navigator.clipboard.writeText(text))
      .then(
        () => "Copied",
        () => "Copy blocked",
      );
    reset = setTimeout(() => {
      status = "";
    }, STATUS_MS);
  }
</script>

<button
  type="button"
  aria-label={name}
  onclick={copy}
  {@attach playOnEnter}
>
  <span class={["trail", { done: status === "Copied" }]}>
    <Icon name="link" />
    {#key status}
      <span class={["word", { arrive: copied }]}>
        <RollText text={status || label} />
      </span>
    {/key}
  </span>
</button>
<span class="visually-hidden" role="status">{status}</span>
