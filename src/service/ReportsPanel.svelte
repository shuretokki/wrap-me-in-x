<script lang="ts">
  import { onMount, tick } from "svelte";
  import { reportKinds } from "#boundary/api-contract.ts";
  import type { CloseReport } from "#boundary/api-contract.ts";
  import ListRow from "#studio/ListRow.svelte";
  import type { Reports } from "./reports.svelte";

  let { reports, pages }: { reports: Reports; pages: string } =
    $props();
  let selected = $state<string>();
  let choice = $state<"taken-down" | "blocked">();
  let reason = $state("");
  let invalid = $state(false);
  let next = $state<HTMLElement>();
  let field = $state<HTMLTextAreaElement>();
  let actions = $state<HTMLUListElement>();
  const row = $derived(
    reports.data?.reports.find(({ id }) => id === selected),
  );
  const heading = $derived(
    choice === "blocked" ? "Block account" : "Take page down",
  );
  const statusWords = {
    dismissed: "Dismissed",
    "taken-down": "Taken down",
    blocked: "Blocked",
  };
  const DAY_MS = 86_400_000;
  const ages = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const dates = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
  });
  const date = (text: string) => dates.format(new Date(text));
  const age = (text: string) =>
    ages.format(
      -Math.max(
        0,
        Math.floor((Date.now() - Date.parse(text)) / DAY_MS),
      ),
      "day",
    );

  async function show(id?: string) {
    selected = id;
    choice = undefined;
    await tick();
    next?.focus();
  }

  async function confirm(outcome: typeof choice) {
    choice = outcome;
    reason = "";
    invalid = false;
    await tick();
    field?.focus();
  }

  async function cancel() {
    const target = choice;
    choice = undefined;
    await tick();
    actions
      ?.querySelector<HTMLButtonElement>(`[data-outcome="${target}"]`)
      ?.focus();
  }

  async function act(decision: CloseReport | { githubId: string }) {
    if (await reports.act(decision)) {
      await show();
    }
  }

  function decide(e: SubmitEvent) {
    e.preventDefault();
    const text = reason.trim();
    invalid = text.length < 10 || text.length > 500;
    if (invalid) {
      field?.focus();
    } else if (row !== undefined && choice !== undefined) {
      void act({ id: row.id, outcome: choice, reason: text });
    }
  }

  onMount(() => void reports.load());
</script>

<p role="status">{reports.busy ? "Updating…" : reports.status}</p>
{#if reports.problem !== ""}
  <p role="alert">{reports.problem}</p>
  <button class="slim" type="button" onclick={reports.load}>
    Reload reports
  </button>
{/if}

{#if row === undefined}
  <h2 tabindex="-1" bind:this={next}>Page reports</h2>
  {#if reports.data === undefined}
    {#if reports.loading}<p>Loading reports…</p>{/if}
  {:else if reports.data.reports.length === 0}
    <p>No reports.</p>
  {:else}
    <ul aria-label="Page reports">
      {#each reports.data.reports as item (item.id)}
        <li>
          <ListRow
            name={reportKinds[item.kind]}
            note={`${item.address}, ${age(item.createdAt)}${
              item.outcome === null
                ? ""
                : ` · ${statusWords[item.outcome]}`
            }`}
            icon={item.closedAt === null ? "alert" : "check"}
            opens
            button={{ onclick: () => void show(item.id) }}
          />
        </li>
      {/each}
    </ul>
  {/if}
  <h2>Blocked accounts</h2>
  {#if reports.data?.blocks.length === 0}
    <p>No blocked accounts.</p>
  {:else if reports.data !== undefined}
    <ul aria-label="Blocked accounts">
      {#each reports.data.blocks as item (item.githubId)}
        <li class="block">
          <ListRow
            name={item.githubId}
            note={`Blocked ${date(item.createdAt)}`}
            icon="lock"
          />
          <p>{item.reason}</p>
          <button
            class="slim"
            type="button"
            disabled={reports.busy}
            onclick={() => void act({ githubId: item.githubId })}
          >
            Unblock
          </button>
        </li>
      {/each}
    </ul>
  {/if}
{:else}
  <button
    class="slim back"
    type="button"
    bind:this={next}
    disabled={reports.busy}
    onclick={() => void show()}
  >
    Back to reports
  </button>
  <h2>{reportKinds[row.kind]}</h2>
  <dl>
    <dt>Address</dt>
    <dd>{row.address} · {row.live ? "Live" : "Offline"}</dd>
    <dt>Details</dt>
    <dd class="details">{row.details}</dd>
    <dt>Name</dt>
    <dd>{row.name ?? "None given"}</dd>
    <dt>Email</dt>
    <dd>{row.email ?? "None given"}</dd>
    <dt>Received</dt>
    <dd><time datetime={row.createdAt}>{date(row.createdAt)}</time></dd>
    {#if row.closedAt !== null}
      <dt>Closed</dt>
      <dd><time datetime={row.closedAt}>{date(row.closedAt)}</time></dd>
      <dt>Outcome</dt>
      <dd>
        {row.outcome === null ? "Closed" : statusWords[row.outcome]}
      </dd>
      <dt>Reason</dt>
      <dd class="details">{row.reason ?? "None given"}</dd>
    {/if}
  </dl>
  <div class="links">
    {#if row.live}
      <a
        class="slim"
        href={`${pages}/${encodeURIComponent(row.address)}`}
        rel="external noopener noreferrer"
        target="_blank">Open page</a
      >
    {/if}
    {#if row.email !== null}
      <a class="slim" href={`mailto:${encodeURIComponent(row.email)}`}>
        Reply by email
      </a>
    {/if}
  </div>
  {#if choice !== undefined}
    <form onsubmit={decide} aria-label={heading}>
      <h3>{heading}?</h3>
      <label for="report-reason">Reason</label>
      <p id="report-reason-hint">Its owner reads this.</p>
      <textarea
        id="report-reason"
        bind:this={field}
        bind:value={reason}
        maxlength="500"
        aria-invalid={invalid}
        aria-describedby={invalid
          ? "report-reason-hint report-reason-error"
          : "report-reason-hint"}></textarea>
      {#if invalid}
        <p id="report-reason-error" role="alert">
          Use 10 to 500 characters.
        </p>
      {/if}
      <div class="links">
        <button
          class="slim"
          type="button"
          disabled={reports.busy}
          onclick={() => void cancel()}>Cancel</button
        >
        <button
          class="slim danger"
          type="submit"
          disabled={reports.busy}
        >
          {heading}
        </button>
      </div>
    </form>
  {:else if row.closedAt === null}
    <ul aria-label="Report actions" bind:this={actions}>
      <li>
        <ListRow
          name="Take page down"
          note="Hide this person's page"
          icon="eye"
          opens
          danger
          button={{
            disabled: reports.busy,
            "data-outcome": "taken-down",
            onclick: () => void confirm("taken-down"),
          }}
        />
      </li>
      <li>
        <ListRow
          name="Block account"
          note="Prevent further publishing"
          icon="lock"
          opens
          danger
          button={{
            disabled: reports.busy,
            "data-outcome": "blocked",
            onclick: () => void confirm("blocked"),
          }}
        />
      </li>
      <li>
        <ListRow
          name="Dismiss"
          note="Close this report"
          icon="check"
          button={{
            disabled: reports.busy,
            onclick: () =>
              void act({ id: row.id, outcome: "dismissed" }),
          }}
        />
      </li>
    </ul>
  {/if}
{/if}

<style>
  a {
    color: var(--color-ink);
    text-decoration: none;
  }

  h2,
  h3,
  dl,
  dd {
    margin: 0;
  }

  dt,
  p {
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  dd {
    margin-block-end: var(--space-2);
  }

  h2 {
    font-size: var(--font-group);
  }

  .details {
    white-space: pre-wrap;
  }

  :is(dd, .block, p) {
    overflow-wrap: anywhere;
  }

  :is(.block, form) {
    display: grid;
    gap: var(--space-2);
  }

  li + li {
    border-block-start: var(--line-width) solid var(--color-line);
  }

  .back {
    justify-self: start;
  }

  .links {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  p:empty,
  .links:empty {
    display: none;
  }

  textarea {
    min-block-size: var(--touch-size);
    border: var(--line-width) solid var(--color-line);
    border-radius: var(--space-2);
    padding: var(--space-2);
    background: var(--color-raised);
    color: inherit;
    font: inherit;
  }

  .danger {
    --fill: var(--color-problem);

    color: var(--color-page);
  }
</style>
