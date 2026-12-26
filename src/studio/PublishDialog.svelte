<script lang="ts">
  import type { ComponentProps } from "svelte";
  import AccountDialog from "./AccountDialog.svelte";
  import Dialog from "./Dialog.svelte";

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
  <Dialog
    bind:this={dialog}
    title="Publishing comes later"
    action="Start over"
    stay="Keep editing"
    onaction={onreset}
  >
    This is a first try of our studio. Your draft stays in this browser,
    and nobody else can see it.
  </Dialog>
{:else}
  <AccountDialog bind:this={dialog} {account} {docs} {problems} />
{/if}
