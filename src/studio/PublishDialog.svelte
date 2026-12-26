<script lang="ts">
  import type { ComponentProps } from "svelte";
  import AccountDialog from "./AccountDialog.svelte";
  import Confirm from "./Confirm.svelte";

  interface Props extends Omit<
    ComponentProps<typeof AccountDialog>,
    "account"
  > {
    /** Missing in a studio without our service. */
    account:
      | ComponentProps<typeof AccountDialog>["account"]
      | undefined;
    onreset: () => void;
  }

  let { account, onreset, docs, problems }: Props = $props();
  let dialog = $state<{ show: (from?: HTMLElement) => void }>();

  /**
   * Open this dialog above Studio.
   *
   * @param from - Publish button in our toolbar.
   * @returns Nothing.
   */
  export function show(from: HTMLElement) {
    dialog?.show(from);
  }
</script>

{#if account === undefined}
  <Confirm
    bind:this={dialog}
    title="Publishing comes later"
    note="Your draft stays in this browser, and nobody else can see it."
    action="Start over"
    stay="Keep editing"
    onaction={onreset}
  >
    <p>
      Start over restores your first draft. Undo brings your edits back.
    </p>
  </Confirm>
{:else}
  <AccountDialog bind:this={dialog} {account} {docs} {problems} />
{/if}
