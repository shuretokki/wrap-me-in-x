<script lang="ts">
  import Button from "#studio/Button.svelte";
  import Confirm from "#studio/Confirm.svelte";
  import Field from "#studio/Field.svelte";
  import ListRow from "#studio/ListRow.svelte";
  import "#studio/theme.css";

  let { data, form } = $props();
  let confirm: ReturnType<typeof Confirm>;
  let revoke: HTMLFormElement;
  let id = $state("");
  const date = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });
</script>

<svelte:head>
  <title>Account · Wrap me in X</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<main class="studio">
  <Button kind="quiet" href="/studio" rel="external">
    Back to Studio
  </Button>
  <h1>Account</h1>
  <p>{data.name}</p>
  <h2>Command line sign-ins</h2>
  {#if data.sessions === undefined}
    <p role="alert">
      Could not load sign-ins. Reload this page to try again.
    </p>
  {:else if data.sessions.length === 0}
    <p>You have no active command line sign-ins.</p>
  {:else}
    <ul aria-label="Active command line sign-ins">
      {#each data.sessions as session (session.id)}
        <li>
          <ListRow
            name={`Revoke sign-in from ${date.format(session.createdAt)} UTC`}
            note={`Expires ${date.format(session.expiresAt)} UTC`}
            icon="lock"
            danger
            opens
            button={{
              onclick: (e) => {
                id = session.id;
                confirm.show(e.currentTarget);
              },
            }}
          />
        </li>
      {/each}
    </ul>
  {/if}
  {#if form?.message}
    <p role="status">{form.message}</p>
  {/if}
  <form method="POST" bind:this={revoke}>
    <Field type="hidden" name="session" value={id} />
    <Field type="hidden" name="owner" value={data.owner} />
  </form>
  <Confirm
    bind:this={confirm}
    title="Revoke this sign-in?"
    note="This terminal will need approval again to read or edit your draft."
    action="Revoke sign-in"
    stay="Keep sign-in"
    onaction={() => revoke.requestSubmit()}
  />
</main>

<style>
  main {
    display: grid;
    gap: var(--space-3);
    max-inline-size: var(--space-profile-width);
    margin-inline: auto;
    padding: var(--space-6) var(--space-4) var(--space-10);
  }

  h1 {
    font-size: var(--text-display);
  }

  h2 {
    font-size: var(--text-heading);
  }

  li + li {
    border-block-start: var(--line-width) solid var(--color-line);
  }
</style>
