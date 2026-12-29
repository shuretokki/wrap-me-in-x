<script lang="ts">
  import { startSignIn } from "#boundary/account.ts";
  import Button from "#studio/Button.svelte";
  import ButtonGroup from "#studio/ButtonGroup.svelte";
  import Field from "#studio/Field.svelte";
  import "#studio/theme.css";

  let { data, form } = $props();
  let trouble = $state("");
  let busy = $state(false);
  let code = $state("");

  async function signIn() {
    busy = true;
    const res = await startSignIn("/device");
    if (res.isOk()) location.assign(res.value.url);
    else {
      trouble = res.error.message;
      busy = false;
    }
  }
</script>

<svelte:head>
  <title>Command line sign-in · Wrap me in X</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<main class="studio">
  <h1>Command line sign-in</h1>
  {#if data.owner === undefined}
    <p>Sign in to review a request from your terminal.</p>
    <Button kind="main" {busy} onclick={() => void signIn()}>
      Continue with GitHub
    </Button>
    {#if trouble}
      <p role="alert">{trouble}</p>
    {/if}
  {:else if form?.done}
    <p role="status">{form.message}</p>
    <Button href="/account" rel="external">Manage sign-ins</Button>
  {:else if form?.reviewCode && form.reviewOwner === data.owner}
    <p>Signed in as {data.name}.</p>
    <h2>Review terminal access</h2>
    <p>Code <strong>{form.reviewCode}</strong></p>
    <p>
      For 30 days, this terminal can read and edit your private draft,
      upload pictures and publish your site to anyone with its address.
    </p>
    <p>Approve only a code from your own terminal.</p>
    <form method="POST" action="?/decide">
      <Field type="hidden" name="owner" value={form.reviewOwner} />
      <Field type="hidden" name="code" value={form.reviewCode} />
      <ButtonGroup>
        <Button type="submit" name="decision" value="denied">
          Deny
        </Button>
        <Button
          type="submit"
          name="decision"
          value="approved"
          kind="main"
        >
          Approve
        </Button>
      </ButtonGroup>
    </form>
  {:else}
    <p>Signed in as {data.name}.</p>
    <form method="POST" action="?/review">
      <Field
        label="Terminal code"
        name="code"
        value={code}
        onchange={(val) => (code = val)}
        submit
        required
        maxlength={16}
        autocapitalize="characters"
        spellcheck={false}
      />
      <Button type="submit" kind="main">Review access</Button>
    </form>
    {#if form?.message}
      <p role="alert">{form.message}</p>
    {/if}
  {/if}
</main>

<style>
  main,
  form {
    display: grid;
    gap: var(--space-3);
  }

  main {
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
</style>
