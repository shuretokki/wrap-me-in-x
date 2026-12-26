<script module lang="ts">
  import { userEvent, within } from "storybook/test";
  import preview from "#storybook/preview.ts";
  import AddressText from "./AddressText.svelte";
  import Button from "./Button.svelte";
  import Choice from "./Choice.svelte";
  import ColourField from "./ColourField.svelte";
  import Confirm from "./Confirm.svelte";
  import DateField from "./DateField.svelte";
  import Empty from "./Empty.svelte";
  import Field from "./Field.svelte";
  import IconButton from "./IconButton.svelte";
  import LinkActions from "./LinkActions.svelte";
  import ListRow from "./ListRow.svelte";
  import LocationField from "./LocationField.svelte";
  import Message from "./Message.svelte";
  import OfflineConfirm from "./OfflineConfirm.svelte";
  import PhoneField from "./PhoneField.svelte";
  import RadioRow from "./RadioRow.svelte";
  import RangeField from "./RangeField.svelte";
  import RepoList from "./RepoList.svelte";
  import SelectField from "./SelectField.svelte";
  import Sheet from "./Sheet.svelte";
  import StatusDot from "./StatusDot.svelte";
  import Switch from "./Switch.svelte";
  import "./density.css";
  import "./theme.css";
  import "./system-stories.css";

  const { Story } = preview.meta({ title: "Studio/Studio system" });
  const palette = [
    ["Page", "page"],
    ["Raised", "raised"],
    ["Hover", "hover"],
    ["Pressed", "pressed"],
    ["Line", "line"],
    ["Edge", "edge"],
    ["Soft", "soft"],
    ["Ink", "ink"],
    ["Accent", "accent"],
    ["Problem", "problem"],
  ];
  const roles = [
    ["Count", "text-count", "32"],
    ["Display", "text-display", "mara"],
    ["Heading", "text-heading", "Publish changes"],
    ["Title", "text-title", "Mara Stone"],
    ["Body", "text-body", "Builds small boats."],
    ["Label", "text-label", "Change address"],
    ["Note", "font-note", "Visitors can't see them yet"],
  ];
  const pages = "https://x.example";
  const noop = () => undefined;
</script>

<script lang="ts">
  const uid = $props.id();
  let name = $state("Mara Stone");
  let address = $state("mara");
  let date = $state("2026-12");
  let phone = $state("+12025550123");
  let place = $state("Seattle, United States");
  let color = $state("#9eb1ff");
  let shown = $state(true);
  let selected = $state(true);
  let pick = $state("account");
  let order = $state("new");
  let region = $state("west");
  let zoom = $state(1);
  let sheet: ReturnType<typeof Sheet>;
  let confirm: ReturnType<typeof Confirm>;
  let offline: ReturnType<typeof OfflineConfirm>;
</script>

{#snippet colors()}
  <div class="grid">
    {#each palette as [label, token] (token)}
      <p class="swatch">
        <span style:--sample-color={`var(--color-${token})`}></span>
        {label}
      </p>
    {/each}
  </div>
{/snippet}

{#snippet text()}
  {#each roles as [label, token, sample] (token)}
    <p class="type">
      <small>{label}</small>
      <span data-role={label} style:--sample-type={`var(--${token})`}>
        {sample}
      </span>
    </p>
  {/each}
{/snippet}

{#snippet buttons()}
  <div class="grid">
    <Button kind="main">Publish changes</Button>
    <Button>Change address</Button>
    <Button kind="danger">Take page offline</Button>
    <Button kind="final">Yes, delete account</Button>
    <Button kind="quiet">Keep editing</Button>
    <Button kind="main" busy>Publishing…</Button>
    <Button kind="main" off>Publish</Button>
    <IconButton label="Close" icon="close" />
  </div>
{/snippet}

{#snippet rows()}
  <div class="rows">
    <ListRow
      name="Address"
      note="x.example/mara"
      icon="globe"
      opens
      button={{ onclick: noop }}
    />
    <ListRow
      name="Delete account"
      note="Removes your page and data"
      icon="trash"
      opens
      danger
      button={{ onclick: noop }}
    />
    <Switch
      label="GitHub tab"
      icon="eye"
      checked={shown}
      hint={shown ? "Shown on your page" : "Hidden"}
      onchange={(val) => {
        shown = val;
      }}
    />
    <Switch
      label="Search engines"
      icon="eye"
      checked
      disabled
      problem="This setting is unavailable."
      onchange={noop}
    />
    <Switch
      label="Pin to top"
      checked={false}
      disabled
      problem="Four posts are pinned already."
      onchange={noop}
    />
    <RadioRow
      label="From your account"
      note="Changed on another device"
      icon="user"
      name={`${uid}-draft`}
      value="account"
      checked={pick === "account"}
      onchange={(val) => {
        pick = val;
      }}
    />
    <RadioRow
      label="From this browser"
      note="Your unsaved changes"
      icon="file"
      name={`${uid}-draft`}
      value="browser"
      checked={pick === "browser"}
      onchange={(val) => {
        pick = val;
      }}
    />
  </div>
  <Choice
    label="Post order"
    name={`${uid}-order`}
    value={order}
    options={[
      ["new", "Newest"],
      ["old", "Oldest"],
      ["custom", "Custom", true],
    ]}
    onchange={(val) => {
      order = val;
    }}
  />
  <RepoList
    name="projects"
    empty="No projects yet"
    items={[
      {
        id: "boats",
        name: "Small boats",
        notes: ["Public project"],
        end: "",
        checked: selected,
        disabled: false,
      },
      {
        id: "kites",
        name: "Kites",
        notes: [],
        end: "Added",
        checked: false,
        disabled: true,
      },
    ]}
    onpick={(_, val) => {
      selected = val;
    }}
  />
{/snippet}

{#snippet fields()}
  <div class="grid">
    <Field
      label="Name"
      name="name"
      value={name}
      onchange={(val) => {
        name = val;
      }}
    />
    <Field
      label="Link"
      name="link"
      value="mara"
      type="url"
      problem="This address is not complete."
      onchange={noop}
    />
    <AddressText
      {pages}
      {address}
      onchange={(val) => {
        address = val;
      }}
    />
    <DateField
      label="When"
      name="date"
      value={date}
      empty="Add a date"
      onchange={(val) => {
        date = val ?? "";
      }}
    />
    <PhoneField
      name="phone"
      value={phone}
      onchange={(val) => {
        phone = val;
      }}
    />
    <LocationField
      value={place}
      onfocus={noop}
      onchange={(val) => {
        place = val ?? "";
      }}
    />
    <ColourField
      label="Accent"
      name="accent"
      value={color}
      problem={undefined}
      onchange={(val) => {
        color = val;
      }}
    />
    <SelectField
      label="Region"
      value={region}
      options={[
        { id: "west", text: "West" },
        { id: "east", text: "East" },
      ]}
      onchange={(val) => {
        region = val;
      }}
    />
    <RangeField
      label="Zoom"
      min={1}
      max={3}
      step={0.1}
      value={zoom}
      onchange={(val) => {
        zoom = val;
      }}
    />
  </div>
{/snippet}

{#snippet popups()}
  <div class="grid">
    <Button
      kind="danger"
      onclick={(e) => offline.show(e.currentTarget)}
    >
      Take page offline
    </Button>
    <Button onclick={(e) => sheet.show(e.currentTarget)}
      >Open sheet</Button
    >
    <Button
      kind="danger"
      onclick={(e) => confirm.show(e.currentTarget)}
    >
      Remove post
    </Button>
  </div>
  <OfflineConfirm bind:this={offline} onaction={noop} />
  <Sheet bind:this={sheet} title="Choose your address">
    <AddressText {pages} address="mara" />
    <LinkActions url={`${pages}/mara`} />
  </Sheet>
  <Confirm
    bind:this={confirm}
    title="Remove this post?"
    note="This removes your post from your draft."
    action="Remove post"
    stay="Keep post"
    onaction={noop}
  />
{/snippet}

{#snippet messages()}
  <div class="grid">
    <StatusDot state="live" text="Live" />
    <StatusDot state="offline" text="Offline" />
    <StatusDot state="problem" text="Not published" />
  </div>
  <Message
    text="Changes waiting"
    note="Visitors can't see them yet"
    action={{ label: "Publish", run: noop, main: true }}
  />
  <Message
    text="Could not publish."
    note="Check your connection."
    problem
    action={{ label: "Try again", run: noop }}
  />
  <Empty
    title="No projects yet"
    note="Public repositories show here."
    action={{ label: "Open GitHub", run: noop }}
  />
{/snippet}

<Story name="Overview">
  {#snippet template()}
    <main class="studio system">
      <h1>Studio system</h1>
      <section>
        <h2>Color</h2>
        {@render colors()}
      </section>
      <section>
        <h2>Text</h2>
        {@render text()}
      </section>
      <section>
        <h2>Buttons</h2>
        {@render buttons()}
      </section>
      <section>
        <h2>Rows and choices</h2>
        {@render rows()}
      </section>
      <section>
        <h2>Fields</h2>
        {@render fields()}
      </section>
      <section>
        <h2>Popup</h2>
        {@render popups()}
      </section>
      <section>
        <h2>States and messages</h2>
        {@render messages()}
      </section>
    </main>
  {/snippet}
</Story>

<Story
  name="Confirm taking a page offline"
  play={async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole("button", {
      name: "Take page offline",
    });
    await userEvent.click(button);
  }}
>
  {#snippet template()}
    <div class="studio system">{@render popups()}</div>
  {/snippet}
</Story>
