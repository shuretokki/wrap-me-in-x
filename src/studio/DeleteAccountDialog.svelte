<script lang="ts">
  import { tick } from "svelte";
  import type { SiteDocuments } from "#lib/content/site.ts";
  import type { Account } from "./account.svelte";
  import Button from "./Button.svelte";
  import { confirmsDelete } from "./delete-confirmation";
  import Field from "./Field.svelte";
  import ListRow from "./ListRow.svelte";
  import Sheet from "./Sheet.svelte";

  let { account, docs }: { account: Account; docs: SiteDocuments } =
    $props();
  let sheet: ReturnType<typeof Sheet>;
  let next = $state<HTMLElement>();
  let text = $state("");
  let removing = $state(false);
  const busy = $derived(account.action.working !== undefined);
  const done = $derived(account.deletion === "deleted");
  const expired = $derived(account.deletion === "expired");
  const word = $derived(account.address || "delete");
  const ready = $derived(
    !busy && confirmsDelete(text, account.address),
  );
  const problem = $derived(
    typeof account.deletion === "object"
      ? account.deletion.message
      : "",
  );

  /**
   * Open confirmation and remember where to return focus.
   *
   * @param from - Button that opened confirmation.
   * @returns Nothing.
   */
  export function show(from: HTMLElement) {
    text = "";
    sheet.show(from);
  }

  function closed() {
    if (done) {
      location.reload();
    }
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (!ready || expired) {
      return;
    }
    removing = true;
    try {
      await account.remove();
      await tick();
      next?.focus();
    } finally {
      removing = false;
    }
  }
</script>

<Sheet
  bind:this={sheet}
  title={done ? "Your account is deleted." : "Delete your account?"}
  closeLabel={done ? null : "Cancel"}
  locked={removing}
  onclose={closed}
>
  {#if done}
    <Button bind:el={next} onclick={() => sheet.close()}>
      Back to studio
    </Button>
  {:else}
    <ul aria-label="What goes">
      <li>
        <ListRow
          name="Page, pictures and draft"
          note="You can’t undo this"
          icon="trash"
        />
      </li>
      <li>
        <ListRow
          name="Our access to GitHub"
          note="We ask GitHub to remove it"
          icon="github"
        />
      </li>
      {#if account.address !== ""}
        <li>
          <ListRow
            name={account.address}
            note="Nobody can use it for 30 days"
            icon="globe"
          />
        </li>
      {/if}
    </ul>
    <Button off={busy} onclick={() => void account.download(docs)}>
      Download my site first
    </Button>
    {#if expired}
      <p role="status">Sign in again first, then delete.</p>
      <Button
        kind="main"
        bind:el={next}
        off={busy}
        onclick={() => void account.signIn()}
      >
        Continue with GitHub
      </Button>
    {:else}
      <form onsubmit={(e) => void submit(e)}>
        <Field
          label={`Type ${word} to confirm`}
          name="confirm-delete"
          placeholder={word}
          value={text}
          onchange={(val) => {
            text = val;
          }}
        />
        <Button kind="final" type="submit" off={!ready} busy={removing}>
          Delete account
        </Button>
      </form>
    {/if}
    <p role="status">
      {account.action.working ?? (problem || account.trouble || "")}
    </p>
  {/if}
</Sheet>

<style>
  li + li {
    border-block-start: var(--line-width) solid var(--color-line);
  }

  form {
    display: grid;
    gap: var(--space-4);
  }

  p {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  p:empty {
    display: none;
  }
</style>
