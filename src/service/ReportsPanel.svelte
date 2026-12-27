<script lang="ts">
  import { onMount, tick } from "svelte";
  import { reportKinds } from "#boundary/api-contract.ts";
  import type { CloseReport } from "#boundary/api-contract.ts";
  import Button from "#studio/Button.svelte";
  import Confirm from "#studio/Confirm.svelte";
  import Field from "#studio/Field.svelte";
  import ListRow from "#studio/ListRow.svelte";
  import Message from "#studio/Message.svelte";
  import type { Reports } from "./reports.svelte";

  let { reports, pages }: { reports: Reports; pages: string } =
    $props();
  let selected = $state<string>();
  let decision = $state<CloseReport | { githubId: string }>();
  let reason = $state("");
  let invalid = $state(false);
  let next = $state<HTMLElement>();
  let field = $state<HTMLInputElement | HTMLTextAreaElement>();
  let sheet: ReturnType<typeof Confirm>;
  const row = $derived(
    reports.data?.reports.find(({ id }) => id === selected),
  );
  const outcome = $derived(
    decision === undefined || "githubId" in decision
      ? "unblock"
      : decision.outcome,
  );
  const reply = $derived(
    outcome === "blocked" || outcome === "taken-down",
  );
  const confirmWords = {
    "taken-down": {
      title: "Take page down?",
      note: "Visitors lose access and its owner sees your reason.",
      action: "Yes, take down",
    },
    blocked: {
      title: "Block account?",
      note: "This takes their page down and prevents further publishing.",
      action: "Yes, block account",
    },
    dismissed: {
      title: "Dismiss this report?",
      note: "This closes this report and leaves publication as it is.",
      action: "Yes, dismiss report",
    },
    unblock: {
      title: "Unblock account?",
      note: "This lets this account publish again.",
      action: "Yes, unblock account",
    },
  };
  const words = $derived(confirmWords[outcome]);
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
    await tick();
    next?.focus();
  }

  async function confirm(
    task: NonNullable<typeof decision>,
    from: HTMLElement,
  ) {
    decision = task;
    reason = "";
    invalid = false;
    await tick();
    sheet.show(from);
  }

  async function decide() {
    if (decision === undefined || reports.busy) {
      return;
    }
    const text = reason.trim();
    invalid = reply && (text.length < 10 || text.length > 500);
    if (invalid) {
      field?.focus();
      return;
    }
    const next = reply ? { ...decision, reason: text } : decision;
    if (await reports.act(next)) {
      await tick();
      sheet.close();
      await show();
    }
  }

  onMount(() => void reports.load());
</script>

<p role="status">{reports.busy ? "Updating…" : reports.status}</p>
{#if reports.problem !== ""}
  <Message
    text={reports.problem}
    problem
    action={{ label: "Try again", run: reports.load }}
  />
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
          <Button
            off={reports.busy}
            onclick={(e) =>
              void confirm(
                { githubId: item.githubId },
                e.currentTarget,
              )}
          >
            Unblock
          </Button>
        </li>
      {/each}
    </ul>
  {/if}
{:else}
  <Button
    kind="quiet"
    style="justify-self: start"
    bind:el={next}
    off={reports.busy}
    onclick={() => void show()}
  >
    Back to reports
  </Button>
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
      <Button
        href={`${pages}/${encodeURIComponent(row.address)}`}
        rel="external noopener noreferrer"
        target="_blank">Open page</Button
      >
    {/if}
    {#if row.email !== null}
      <Button href={`mailto:${encodeURIComponent(row.email)}`}>
        Reply by email
      </Button>
    {/if}
  </div>
  {#if row.closedAt === null}
    <ul aria-label="Report actions">
      <li>
        <ListRow
          name="Take page down"
          note="Hide this person's page"
          icon="eye"
          opens
          danger
          button={{
            disabled: reports.busy,
            onclick: (e) =>
              void confirm(
                { id: row.id, outcome: "taken-down", reason: "" },
                e.currentTarget,
              ),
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
            onclick: (e) =>
              void confirm(
                { id: row.id, outcome: "blocked", reason: "" },
                e.currentTarget,
              ),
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
            onclick: (e) =>
              void confirm(
                { id: row.id, outcome: "dismissed" },
                e.currentTarget,
              ),
          }}
        />
      </li>
    </ul>
  {/if}
{/if}

<Confirm
  bind:this={sheet}
  {...words}
  stay="Cancel"
  locked={reports.busy}
  keepOpen
  onaction={() => void decide()}
>
  {#if reply}
    <Field
      label="Reason"
      name="report-reason"
      bind:el={field}
      value={reason}
      onchange={(text) => {
        reason = text;
      }}
      maxlength={500}
      disabled={reports.busy}
      hint={outcome === "blocked" ? "Its owner reads this." : undefined}
      problem={invalid ? "Use 10 to 500 characters." : undefined}
      long
    />
  {/if}
  {#if reports.problem !== ""}
    <Message text={reports.problem} problem />
  {/if}
</Confirm>

<style>
  h2,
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
    font-size: var(--text-heading);
  }

  .details {
    white-space: pre-wrap;
  }

  :is(dd, .block, p) {
    overflow-wrap: anywhere;
  }

  .block {
    display: grid;
    gap: var(--space-2);
  }

  li + li {
    border-block-start: var(--line-width) solid var(--color-line);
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
</style>
