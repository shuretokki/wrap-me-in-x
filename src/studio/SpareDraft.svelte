<script lang="ts">
  import { tick, untrack } from "svelte";
  import type { Account } from "./account.svelte";
  import Button from "./Button.svelte";
  import type { Draft } from "./draft.svelte";
  import RadioRow from "./RadioRow.svelte";
  import Sheet from "./Sheet.svelte";

  let { account, draft }: { account: Account; draft: Draft } = $props();
  const uid = $props.id();
  let sheet: ReturnType<typeof Sheet>;
  let choice = $state<string>();
  let busy = $state(false);

  $effect(() => {
    if (account.spare !== undefined) {
      choice = undefined;
      untrack(() => sheet.show());
    }
  });

  async function choose() {
    const { spare } = account;
    if (spare === undefined || choice === undefined || busy) {
      return;
    }
    const other = choice === "browser";
    const docs = other ? spare.docs : draft.docs;
    busy = true;
    try {
      if (await account.decide(docs, spare)) {
        if (other) {
          draft.change("account!", docs);
        }
      }
    } finally {
      busy = false;
    }
    await tick();
    if (account.spare === undefined) {
      sheet.close();
    }
  }
</script>

<Sheet
  bind:this={sheet}
  title="Which draft is right?"
  locked={busy}
  onclose={() => {
    choice = undefined;
  }}
>
  <fieldset aria-label="Draft to keep" disabled={busy}>
    <div>
      <RadioRow
        label="From your account"
        note={account.spare?.from === "mine"
          ? "Changed on another device"
          : "Your signed-in draft"}
        icon="user"
        name={uid}
        value="account"
        checked={choice === "account"}
        onchange={(val) => {
          choice = val;
        }}
      />
    </div>
    <div>
      <RadioRow
        label="From this browser"
        note={account.spare?.from === "mine"
          ? "Your unsaved changes"
          : "Made without signing in"}
        icon="file"
        name={uid}
        value="browser"
        checked={choice === "browser"}
        onchange={(val) => {
          choice = val;
        }}
      />
    </div>
  </fieldset>
  <p>We remove the draft you don't pick.</p>
  <Button
    kind="main"
    off={choice === undefined}
    {busy}
    onclick={() => void choose()}>Keep this draft</Button
  >
  <p role="status">{account.trouble ?? ""}</p>
</Sheet>

<style>
  fieldset {
    min-inline-size: 0;
    margin: 0;
    border: 0;
    padding: 0;
  }

  div + div {
    border-block-start: var(--line-width) solid var(--color-line);
  }

  p {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  p:empty {
    position: absolute;
  }
</style>
