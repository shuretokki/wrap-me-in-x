<script lang="ts">
  import AddRow from "./AddRow.svelte";
  import EditRow from "./EditRow.svelte";
  import Field from "./Field.svelte";
  import { filled } from "./filled";
  import { put } from "./put";

  interface Link {
    url: string;
    label?: string | undefined;
  }
  interface Props {
    links: Array<Link>;
    /** Most links in this list. */
    max: number;
    /** Unique start for names of these fields. */
    name: string;
    /** Names a link that has no text of its own. */
    guess: (url: string) => string;
    /** Whether a link needs a text field. Leave it out for always. */
    asksText?: (link: Link) => boolean;
    problem: (name: string) => string | undefined;
    onchange: (name: string, links: Array<Link>) => void;
  }

  let {
    links,
    max,
    name,
    guess,
    asksText = () => true,
    problem,
    onchange,
  }: Props = $props();
</script>

{#each links as link, i (i)}
  {const asks = $derived(asksText(link))}
  <EditRow
    single={!asks}
    remove={`Remove link ${i + 1}`}
    onremove={() =>
      onchange(
        "links!",
        links.filter((_, k) => k !== i),
      )}
  >
    <Field
      label={asks ? "Address" : guess(link.url)}
      name={`${name}-${i}`}
      type="url"
      placeholder="https://"
      value={link.url}
      problem={problem(`links.${i}.url`)}
      onchange={(url) =>
        onchange(`links.${i}.url`, put(links, i, { url }))}
    />
    {#if asks}
      <Field
        label="Text"
        name={`${name}-label-${i}`}
        placeholder={URL.canParse(link.url) ? guess(link.url) : "Name"}
        value={link.label ?? ""}
        onchange={(val) =>
          onchange(
            `links.${i}.label`,
            put(links, i, { label: filled(val) }),
          )}
      />
    {/if}
  </EditRow>
{/each}
{#if links.length < max}
  <AddRow
    text="Add link"
    onadd={() =>
      onchange("links!", [...links, { url: "", label: undefined }])}
  />
{/if}
